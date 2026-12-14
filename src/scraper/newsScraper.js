const crypto = require('node:crypto');
const cheerio = require('cheerio');
const Parser = require('rss-parser');
const { FEEDS, COUNTRY_MAP } = require('../config/sources');
const { ACG_FEEDS, classifyAcgArticle } = require('../config/acgSources');
const ALL_FEEDS = [...FEEDS, ...ACG_FEEDS];
const {
  stmts,
  DOMESTIC_RETENTION_DAYS,
  INTL_RETENTION_DAYS,
  DOMESTIC_RETENTION_MS,
  INTL_RETENTION_MS,
  getCutoffPair,
  pruneExpired,
} = require('../db/database');
const { classifyArticle, extractKeywords } = require('./classifier');
const {
  fetchAndExtractArticle,
  decodeHtmlBuffer,
  cleanText,
  isEntireTextInvalid,
  stripNoiseLines,
  escapeHtml,
  resolveUrl,
  USER_AGENT,
} = require('./articleExtractor');
const { refreshAllTrendScores } = require('./trending');

const SCRAPE_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes

const rssParser = new Parser({
  timeout: 12000,
  headers: {
    'User-Agent': USER_AGENT,
    Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*',
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: true }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: true }],
      ['media:group', 'mediaGroup'],
      ['content:encoded', 'contentEncoded'],
    ],
  },
});

const schedulerState = {
  isRunning: false,
  lastRunStartedAt: null,
  lastRunFinishedAt: null,
  nextRunAt: null,
  lastNewCount: 0,
  lastUpdatedCount: 0,
  lastPrunedCount: 0,
  lastNewArticleIds: [],
  lastError: '',
  feedStats: {},
  timer: null,
};

function makeArticleId(url) {
  return crypto.createHash('sha256').update(url).digest('hex').slice(0, 24);
}

function cleanUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(rawUrl.trim());
    // Strip common tracking query params so duplicates collapse cleanly
    for (const p of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'from']) {
      u.searchParams.delete(p);
    }
    return u.href;
  } catch {
    return rawUrl.trim();
  }
}

function extractRssImages(item, baseUrl) {
  const urls = [];
  const pushUrl = (raw) => {
    const u = resolveUrl(raw, baseUrl);
    if (u && !urls.includes(u)) urls.push(u);
  };

  if (item.enclosure && item.enclosure.url && (!item.enclosure.type || item.enclosure.type.startsWith('image'))) {
    pushUrl(item.enclosure.url);
  }
  if (Array.isArray(item.mediaContent)) {
    for (const m of item.mediaContent) {
      if (m && m.$ && m.$.url) pushUrl(m.$.url);
    }
  }
  if (Array.isArray(item.mediaThumbnail)) {
    for (const m of item.mediaThumbnail) {
      if (m && m.$ && m.$.url) pushUrl(m.$.url);
    }
  }
  if (item.mediaGroup && Array.isArray(item.mediaGroup['media:thumbnail'])) {
    for (const m of item.mediaGroup['media:thumbnail']) {
      if (m && m.$ && m.$.url) pushUrl(m.$.url);
    }
  }
  // Extract HD thumbnail for official YouTube channel Atom feeds
  if (baseUrl && baseUrl.includes('youtube.com/watch')) {
    try {
      const vid = new URL(baseUrl).searchParams.get('v');
      if (vid) pushUrl(`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`);
    } catch {}
  }
  const htmlChunk = item.contentEncoded || item.content || item.summary || '';
  if (htmlChunk && htmlChunk.includes('<img')) {
    try {
      const $ = cheerio.load(htmlChunk);
      $('img').each((_, el) => {
        pushUrl($(el).attr('src') || $(el).attr('data-src'));
      });
    } catch {
      // ignore
    }
  }
  return urls.map((url) => ({ url, alt: item.title || '', caption: '' }));
}

function stripHtmlText(html) {
  if (!html) return '';
  try {
    const $ = cheerio.load(html);
    $('script, style').remove();
    return cleanText($.text());
  } catch {
    return cleanText(String(html).replace(/<[^>]+>/g, ' '));
  }
}

function parsePublishedMs(item) {
  const raw = item.isoDate || item.pubDate || item.date;
  if (raw) {
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms)) {
      // Clamp future timestamps slightly ahead due to timezone quirks
      const maxAllowed = Date.now() + 15 * 60 * 1000;
      return Math.min(ms, maxAllowed);
    }
  }
  return Date.now();
}

async function runPool(items, concurrency, worker) {
  const results = [];
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

async function fetchFeedXml(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arrayBuf = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || '';
    return decodeHtmlBuffer(arrayBuf, contentType);
  } finally {
    clearTimeout(timer);
  }
}

function parseNewsSitemapXml(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items = [];
  $('url').each((_, el) => {
    const $el = $(el);
    const link = $el.find('loc').first().text().trim();
    const title =
      $el.find('news\\:title').first().text().trim() ||
      $el.find('title').first().text().trim();
    const isoDate =
      $el.find('news\\:publication_date').first().text().trim() ||
      $el.find('lastmod').first().text().trim();
    const imgLoc = $el.find('image\\:loc').first().text().trim();
    if (!link || !title) return;
    items.push({
      link,
      title,
      isoDate,
      mediaThumbnail: imgLoc ? [{ $: { url: imgLoc } }] : [],
    });
  });
  return { items };
}

async function ingestFeed(feedConfig) {
  const isAcg = feedConfig.scope === 'acg';
  const retentionMs = feedConfig.scope === 'domestic' ? DOMESTIC_RETENTION_MS : INTL_RETENTION_MS;
  const cutoff = Date.now() - retentionMs;
  const country = isAcg
    ? {
        code: feedConfig.countryCode || 'GLOBAL',
        name: feedConfig.countryName || '歐美／國際',
        region: feedConfig.region || '歐美／國際',
      }
    : COUNTRY_MAP[feedConfig.countryCode] || COUNTRY_MAP.INTL;

  try {
    const xml = await fetchFeedXml(feedConfig.url, 12000);
    const feed = xml.includes('<urlset')
      ? parseNewsSitemapXml(xml)
      : await rssParser.parseString(xml);
    const items = (feed.items || []).slice(0, feedConfig.limit || 25);
    let inserted = 0;
    const newArticles = [];

    for (const item of items) {
      const url = cleanUrl(item.link || item.guid);
      const ytDesc = item.mediaGroup && Array.isArray(item.mediaGroup['media:description'])
        ? String(item.mediaGroup['media:description'][0] || '')
        : '';
      const rawRssFull = stripHtmlText(item.contentEncoded || item.content || ytDesc || '');
      const rssFullText = isEntireTextInvalid(rawRssFull) ? '' : stripNoiseLines(rawRssFull);
      const rawRssSum = stripHtmlText(item.contentSnippet || item.summary || ytDesc || rssFullText).slice(0, 320);
      const rssSummary = isEntireTextInvalid(rawRssSum) ? '' : stripNoiseLines(rawRssSum).slice(0, 320);

      // Bluesky RSS posts often leave <title> empty and put the full tweet text in <description>
      let title = cleanText(item.title || '');
      if (!title && feedConfig.isSocialFeed && rssSummary) {
        title = rssSummary.slice(0, 90) + (rssSummary.length > 90 ? '…' : '');
      }
      if (!url || !title || !url.startsWith('http')) continue;
      // Skip video-only stub pages (e.g. CBS News /video/) that carry no written article text
      if (/\/video\//i.test(url) && feedConfig.publisherId === 'cbs') continue;

      const publishedAt = parsePublishedMs(item);
      if (publishedAt < cutoff) continue;

      const existing = stmts.getArticleByUrl.get(url);
      if (existing) continue;

      const initialBody = rssFullText.length > rssSummary.length ? rssFullText : rssSummary;
      const rssImages = extractRssImages(item, url);
      const coverImage = rssImages[0] ? rssImages[0].url : '';

      const { category, categoryLabel } = isAcg
        ? classifyAcgArticle({
            title,
            summary: rssSummary,
            contentText: initialBody,
            defaultCategory: feedConfig.defaultCategory,
            isSocialFeed: Boolean(feedConfig.isSocialFeed),
          })
        : classifyArticle({
            title,
            summary: rssSummary,
            contentText: initialBody,
            defaultCategory: feedConfig.defaultCategory,
            scope: feedConfig.scope,
          });

      const keywords = extractKeywords(title, rssSummary);
      const id = makeArticleId(url);
      const isDirectSocial = Boolean(feedConfig.isSocialFeed);
      const socialHtml = initialBody
        ? initialBody
            .split(/\n+/)
            .filter(Boolean)
            .map((line) => `<p>${escapeHtml(line)}</p>`)
            .join('\n')
        : `<p>${escapeHtml(title)}</p>`;

      const info = stmts.insertArticle.run({
        id,
        url,
        title,
        summary: rssSummary || title,
        content_html: isDirectSocial ? socialHtml : initialBody ? `<p>${escapeHtml(initialBody)}</p>` : '',
        content_text: initialBody || (isDirectSocial ? title : ''),
        images_json: JSON.stringify(rssImages),
        cover_image: coverImage,
        scope: feedConfig.scope,
        country_code: country.code,
        country_name: country.name,
        region: country.region,
        publisher_id: feedConfig.publisherId,
        publisher_name: feedConfig.publisherName,
        category,
        category_label: categoryLabel,
        published_at: publishedAt,
        fetched_at: Date.now(),
        full_scraped: isDirectSocial ? 1 : 0,
        trend_score: 0,
        keywords_json: JSON.stringify(keywords),
      });

      if (info.changes > 0) {
        inserted++;
        if (!isDirectSocial) {
          newArticles.push({
            id,
            url,
            title,
            summary: rssSummary,
            publisher_id: feedConfig.publisherId,
            category,
            scope: feedConfig.scope,
            published_at: publishedAt,
          });
        }
      }
    }

    schedulerState.feedStats[feedConfig.id] = {
      ok: true,
      inserted,
      totalInFeed: items.length,
      checkedAt: Date.now(),
    };
    return newArticles;
  } catch (err) {
    schedulerState.feedStats[feedConfig.id] = {
      ok: false,
      error: err.message || 'Feed error',
      checkedAt: Date.now(),
    };
    return [];
  }
}

async function scrapeFullArticleRecord(record) {
  const extracted = await fetchAndExtractArticle(record.url, record.publisher_id);
  const existingRow = stmts.getArticleById.get(record.id);
  if (!existingRow) return false;

  let existingImages = [];
  try {
    existingImages = JSON.parse(existingRow.images_json || '[]');
  } catch {
    existingImages = [];
  }

  if (extracted && extracted.success) {
    // Merge extracted images with any RSS images, deduplicating by URL
    const mergedMap = new Map();
    for (const img of [...(extracted.images || []), ...existingImages]) {
      if (img && img.url && !mergedMap.has(img.url)) {
        mergedMap.set(img.url, img);
      }
    }
    const mergedImages = [...mergedMap.values()].slice(0, 15);
    const bestCover = extracted.coverImage || existingRow.cover_image || (mergedImages[0]?.url || '');

    const { category, categoryLabel } = existingRow.scope === 'acg'
      ? classifyAcgArticle({
          title: existingRow.title,
          summary: extracted.summary || existingRow.summary,
          contentText: extracted.contentText,
          defaultCategory: existingRow.category,
        })
      : classifyArticle({
          title: existingRow.title,
          summary: extracted.summary || existingRow.summary,
          contentText: extracted.contentText,
          defaultCategory: existingRow.category,
          scope: existingRow.scope,
        });
    const keywords = extractKeywords(existingRow.title, `${extracted.summary} ${extracted.contentText.slice(0, 300)}`);

    stmts.updateFullContent.run({
      id: record.id,
      content_html: extracted.contentHtml,
      content_text: extracted.contentText,
      summary: extracted.summary || existingRow.summary,
      images_json: JSON.stringify(mergedImages),
      cover_image: bestCover,
      full_scraped: 1,
      category,
      category_label: categoryLabel,
      keywords_json: JSON.stringify(keywords),
    });
    return true;
  }

  // Even if full body extraction couldn't get long text, save any og:image discovered and mark attempted (-1 -> retry on demand)
  const fallbackImages = [...(extracted?.images || []), ...existingImages];
  const dedup = [];
  const seen = new Set();
  for (const img of fallbackImages) {
    if (img && img.url && !seen.has(img.url)) {
      seen.add(img.url);
      dedup.push(img);
    }
  }
  const bestCover = extracted?.coverImage || existingRow.cover_image || (dedup[0]?.url || '');
  const safeExtractedText = extracted?.contentText && !isEntireTextInvalid(extracted.contentText) ? extracted.contentText : '';
  const safeExistingText = existingRow.content_text && !isEntireTextInvalid(existingRow.content_text) ? existingRow.content_text : '';
  const finalText = safeExtractedText.length >= safeExistingText.length ? safeExtractedText : safeExistingText;
  const finalHtml =
    safeExtractedText.length >= safeExistingText.length && safeExtractedText
      ? extracted.contentHtml
      : safeExistingText
        ? existingRow.content_html
        : '';
  const safeExtractedSum = extracted?.summary && !isEntireTextInvalid(extracted.summary) ? extracted.summary : '';
  const safeExistingSum = existingRow.summary && !isEntireTextInvalid(existingRow.summary) ? existingRow.summary : '';
  const finalSummary = safeExtractedSum || safeExistingSum || '';

  const finalFullScraped = safeExtractedText.length > 40 ? 1 : -1;

  // Never keep completely blank articles that failed full-text scraping AND have no summary text
  if (finalFullScraped === -1 && finalText.length < 25 && finalSummary.length < 25) {
    stmts.deleteArticleById.run(record.id);
    return false;
  }

  stmts.updateFullContent.run({
    id: record.id,
    content_html: finalHtml,
    content_text: finalText,
    summary: finalSummary,
    images_json: JSON.stringify(dedup.slice(0, 10)),
    cover_image: bestCover,
    full_scraped: finalFullScraped,
    category: existingRow.category,
    category_label: existingRow.category_label,
    keywords_json: existingRow.keywords_json,
  });
  return false;
}

async function runScrapeCycle(reason = 'scheduled', options = {}) {
  if (schedulerState.isRunning) {
    return { skipped: true, message: 'Scrape already in progress' };
  }

  const maxFullScrape = Number(options.maxFullScrape) || 240;
  const concurrency = Number(options.concurrency) || 16;

  schedulerState.isRunning = true;
  schedulerState.lastRunStartedAt = Date.now();
  schedulerState.lastError = '';

  const runRow = stmts.insertRun.run(schedulerState.lastRunStartedAt, 'running');
  const runId = Number(runRow.lastInsertRowid);

  console.log(`[Scraper] Starting news fetch cycle (${reason}) across ${ALL_FEEDS.length} feeds (${FEEDS.length} general + ${ACG_FEEDS.length} ACG)...`);

  try {
    // 1. Prune articles older than retention window
    const pruned = pruneExpired();

    // 2. Fetch all RSS/Sitemap feeds in parallel (concurrency 20, hard 15s total guard per feed)
    const rssStart = Date.now();
    const perFeedNew = await runPool(ALL_FEEDS, 20, (feed) =>
      Promise.race([
        ingestFeed(feed),
        new Promise((resolve) => setTimeout(() => resolve([]), 15000)),
      ])
    );
    const newlyInserted = perFeedNew.flat();
    console.log(
      `[Scraper] RSS phase done in ${((Date.now() - rssStart) / 1000).toFixed(1)}s — new items: ${newlyInserted.length}`
    );

    // 3. Refresh trending scores immediately after RSS ingestion so UI updates quickly
    refreshAllTrendScores();

    // 4. Scrape full article text & images for newly added + pending articles, strictly NEWEST FIRST across all countries
    const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
    const pending = stmts.getPendingScrape.all(domCutoff, intlCutoff, maxFullScrape);
    const scrapeTargetsMap = new Map();
    for (const a of [...pending, ...newlyInserted]) {
      if (!scrapeTargetsMap.has(a.id)) scrapeTargetsMap.set(a.id, a);
    }
    const scrapeTargets = [...scrapeTargetsMap.values()]
      .sort((a, b) => Number(b.published_at || 0) - Number(a.published_at || 0))
      .slice(0, maxFullScrape);
    const budgetMs = Number(options.budgetMs) || 90000;
    const scrapeDeadline = Date.now() + budgetMs;

    let fullUpdated = 0;
    const scrapeResults = await runPool(scrapeTargets, concurrency, async (rec) => {
      if (Date.now() > scrapeDeadline) return false;
      try {
        return await Promise.race([
          scrapeFullArticleRecord(rec),
          new Promise((resolve) => setTimeout(() => resolve(false), 18000)),
        ]);
      } catch {
        return false;
      }
    });
    fullUpdated = scrapeResults.filter(Boolean).length;

    // 5. Clean up any remaining blank failed stubs & recompute trending scores
    stmts.deleteEmptyFailed.run();
    refreshAllTrendScores();

    schedulerState.lastRunFinishedAt = Date.now();
    schedulerState.lastNewCount = newlyInserted.length;
    schedulerState.lastNewArticleIds = newlyInserted.slice(0, 30).map((a) => a.id);
    schedulerState.lastUpdatedCount = fullUpdated;
    schedulerState.lastPrunedCount = pruned;
    schedulerState.nextRunAt = Date.now() + SCRAPE_INTERVAL_MS;

    stmts.finishRun.run(
      schedulerState.lastRunFinishedAt,
      'success',
      newlyInserted.length,
      fullUpdated,
      pruned,
      '',
      runId
    );

    const elapsed = ((schedulerState.lastRunFinishedAt - schedulerState.lastRunStartedAt) / 1000).toFixed(1);
    console.log(
      `[Scraper] Finished in ${elapsed}s — new: ${newlyInserted.length}, full-scraped: ${fullUpdated}/${scrapeTargets.length}, pruned(>14d): ${pruned}`
    );

    return {
      ok: true,
      newArticles: newlyInserted.length,
      fullScraped: fullUpdated,
      pruned,
    };
  } catch (err) {
    schedulerState.lastRunFinishedAt = Date.now();
    schedulerState.lastError = err.message || String(err);
    schedulerState.nextRunAt = Date.now() + SCRAPE_INTERVAL_MS;
    stmts.finishRun.run(
      schedulerState.lastRunFinishedAt,
      'error',
      0,
      0,
      0,
      schedulerState.lastError,
      runId
    );
    console.error('[Scraper] Cycle failed:', err);
    return { ok: false, error: schedulerState.lastError };
  } finally {
    schedulerState.isRunning = false;
  }
}

function startScheduler() {
  if (schedulerState.timer) return;
  schedulerState.nextRunAt = Date.now() + SCRAPE_INTERVAL_MS;

  // Kick off initial scrape immediately in background
  runScrapeCycle('startup').catch((e) => console.error('[Scraper] Startup error:', e));

  // Schedule automatic fetch every 5 minutes
  schedulerState.timer = setInterval(() => {
    runScrapeCycle('interval-5m').catch((e) => console.error('[Scraper] Interval error:', e));
  }, SCRAPE_INTERVAL_MS);
}

function getSchedulerStatus() {
  const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
  const totalRow = stmts.countAllActive.get(domCutoff, intlCutoff);
  const runs = stmts.getLastRuns.all();
  const workingFeeds = Object.values(schedulerState.feedStats).filter((s) => s.ok).length;

  // Gather newly fetched articles from latest run (with refreshed summaries after full scrape)
  let newArticlesPreview = [];
  if (schedulerState.lastNewArticleIds.length > 0) {
    for (const id of schedulerState.lastNewArticleIds.slice(0, 20)) {
      const row = stmts.getArticleById.get(id);
      if (row) {
        newArticlesPreview.push({
          id: row.id,
          title: row.title,
          summary: row.summary || (row.content_text || '').slice(0, 180),
          country_code: row.country_code,
          country_name: row.country_name,
          publisher_name: row.publisher_name,
          category: row.category,
          category_label: row.category_label,
          published_at: row.published_at,
          fetched_at: row.fetched_at,
        });
      }
    }
  }
  const latestFetchedFallback =
    newArticlesPreview.length > 0
      ? []
      : stmts.getLatestFetched.all(domCutoff, intlCutoff, 12).map((row) => ({
          id: row.id,
          title: row.title,
          summary: row.summary || '',
          country_code: row.country_code,
          country_name: row.country_name,
          publisher_name: row.publisher_name,
          category: row.category,
          category_label: row.category_label,
          published_at: row.published_at,
          fetched_at: row.fetched_at,
        }));

  return {
    isRunning: schedulerState.isRunning,
    intervalMinutes: 5,
    retentionDays: INTL_RETENTION_DAYS,
    domesticRetentionDays: DOMESTIC_RETENTION_DAYS,
    intlRetentionDays: INTL_RETENTION_DAYS,
    lastRunStartedAt: schedulerState.lastRunStartedAt,
    lastRunFinishedAt: schedulerState.lastRunFinishedAt,
    nextRunAt: schedulerState.nextRunAt,
    lastNewCount: schedulerState.lastNewCount,
    lastUpdatedCount: schedulerState.lastUpdatedCount,
    lastPrunedCount: schedulerState.lastPrunedCount,
    lastError: schedulerState.lastError,
    totalActiveArticles: Number(totalRow ? totalRow.total : 0),
    totalFeeds: ALL_FEEDS.length,
    workingFeeds,
    recentRuns: runs.slice(0, 5),
    newArticles: newArticlesPreview,
    recentFetchedArticles: latestFetchedFallback,
  };
}

module.exports = {
  SCRAPE_INTERVAL_MS,
  runScrapeCycle,
  scrapeFullArticleRecord,
  startScheduler,
  getSchedulerStatus,
};
