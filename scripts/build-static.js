const fs = require('node:fs');
const path = require('node:path');
const { CATEGORIES, LIFE_SUBTOPICS, COUNTRIES, DOMESTIC_PUBLISHERS, PUBLISHERS_BY_COUNTRY } = require('../src/config/sources');
const {
  db,
  stmts,
  DOMESTIC_RETENTION_DAYS,
  getCutoffPair,
  pruneExpired,
  getFacets,
} = require('../src/db/database');
const { runScrapeCycle, getSchedulerStatus } = require('../src/scraper/newsScraper');
const { getTodayTrending } = require('../src/scraper/trending');
const { classifyArticle } = require('../src/scraper/classifier');
const { cleanText, isEntireTextInvalid, stripNoiseLines } = require('../src/scraper/articleExtractor');

const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_OUT_DIR = path.join(DIST_DIR, 'data');
const ARTICLES_OUT_DIR = path.join(DATA_OUT_DIR, 'articles');

/**
 * Rewrite /api/image-proxy?url=... into direct image URLs with referrerpolicy="no-referrer"
 * so full article HTML renders cleanly on GitHub Pages static hosting.
 */
function rewriteHtmlForStatic(html) {
  if (!html) return '';
  return html.replace(/src="\/api\/image-proxy\?url=([^"]+)"/g, (_, encoded) => {
    try {
      const decoded = decodeURIComponent(encoded).replace(/"/g, '&quot;');
      return `src="${decoded}" referrerpolicy="no-referrer"`;
    } catch {
      return `src=""`;
    }
  });
}

/**
 * Optionally hydrate SQLite from the previously deployed GitHub Pages JSON snapshot
 * so the 14-day rolling archive persists across stateless GitHub Actions runs.
 */
async function hydrateFromPreviousStore() {
  const prevUrl = process.env.PREV_STORE_URL;
  if (!prevUrl) return 0;

  try {
    console.log(`[BuildStatic] Checking previous 14-day archive at ${prevUrl}...`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${prevUrl}?t=${Date.now()}`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      console.log(`[BuildStatic] No existing archive found (HTTP ${res.status}), starting fresh.`);
      return 0;
    }
    const rows = await res.json();
    if (!Array.isArray(rows)) return 0;

    const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
    const removedBlockedPubs = new Set(['zeit', 'nyt', 'sky_uk', 'marketwatch', 'lemonde']);
    let restored = 0;
    for (const r of rows) {
      if (!r || !r.id || !r.url || !r.title) continue;
      if (removedBlockedPubs.has(r.publisher_id)) continue;
      if (r.publisher_id === 'cbs' && /\/video\//i.test(r.url)) continue;
      const minTs = r.scope === 'domestic' ? domCutoff : intlCutoff;
      if (Number(r.published_at) < minTs) continue;

      const cleanedTitle = cleanText(r.title);
      const rawSummary = cleanText(r.summary || '');
      const rawText = String(r.content_text || '').trim();
      const isBadSummary = rawSummary.length > 0 && isEntireTextInvalid(rawSummary);
      const isBadText = rawText.length > 0 && isEntireTextInvalid(rawText);
      const cleanedSummary = isBadSummary ? '' : stripNoiseLines(rawSummary).slice(0, 320);
      const cleanedText = isBadText ? '' : stripNoiseLines(rawText);
      const cleanedHtml = isBadText ? '' : r.content_html || '';

      // Drop previously failed articles that have virtually no text at all
      if (Number(r.full_scraped) === -1 && cleanedText.length < 25 && cleanedSummary.length < 25) {
        continue;
      }

      // Re-classify so newly added categories (like 氣象) apply immediately to archived articles
      const { category, categoryLabel } = classifyArticle({
        title: cleanedTitle,
        summary: cleanedSummary,
        contentText: cleanedText,
        defaultCategory: r.category || 'world',
        scope: r.scope || 'international',
      });

      // Targeted re-queue ONLY for articles that truly need upgrading (never flood queue with already-good rows or failed paywalls!)
      const ev = Number(r.extractor_v || 0);
      const isTruncatedTail = /(\.\.\.|…|\[…\])$/.test(cleanedText);
      const alreadyCompleteYahoo =
        r.publisher_id === 'yahoo_tw' &&
        !isBadText &&
        !isTruncatedTail &&
        cleanedText.length >= 250 &&
        cleanedHtml.includes('<p>');
      const needsRescrape =
        isBadText ||
        (Number(r.full_scraped) === 0 && !alreadyCompleteYahoo) ||
        (r.publisher_id === 'kbs' && (ev < 5 || cleanedText.includes('Cookie') || cleanedText.length < 130)) ||
        (r.publisher_id === 'chosun' && ev < 5 && cleanedText.length < 400) ||
        (r.publisher_id === 'rthk' && ev < 5) ||
        (r.publisher_id === 'yahoo_tw' && (cleanedText.length < 180 || isTruncatedTail));

      const info = stmts.insertArticle.run({
        id: r.id,
        url: r.url,
        title: cleanedTitle,
        summary: cleanedSummary,
        content_html: cleanedHtml,
        content_text: cleanedText,
        images_json: typeof r.images_json === 'string' ? r.images_json : JSON.stringify(r.images || []),
        cover_image: r.cover_image || '',
        scope: r.scope || 'international',
        country_code: r.country_code || 'INTL',
        country_name: r.country_name || '全球綜合',
        region: r.region || '全球',
        publisher_id: r.publisher_id || 'unknown',
        publisher_name: r.publisher_name || 'Unknown',
        category,
        category_label: categoryLabel,
        published_at: Number(r.published_at) || Date.now(),
        fetched_at: Number(r.fetched_at) || Date.now(),
        full_scraped: needsRescrape ? 0 : alreadyCompleteYahoo ? 1 : Number(r.full_scraped) || 0,
        trend_score: Number(r.trend_score) || 0,
        keywords_json: typeof r.keywords_json === 'string' ? r.keywords_json : JSON.stringify(r.keywords || []),
      });
      if (info.changes > 0) restored++;
    }
    console.log(`[BuildStatic] Restored ${restored} articles from previous 14-day archive.`);
    return restored;
  } catch (err) {
    console.log(`[BuildStatic] Skipped archive hydration: ${err.message}`);
    return 0;
  }
}

async function main() {
  const skipScrape = process.env.SKIP_SCRAPE === '1';

  await hydrateFromPreviousStore();

  if (!skipScrape) {
    const maxFull = Number(process.env.MAX_FULL_SCRAPE || 2000);
    await runScrapeCycle('github-actions', { maxFullScrape: maxFull, concurrency: 40, budgetMs: 180000 });
  } else {
    pruneExpired();
  }

  // Clean and prepare dist/
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(ARTICLES_OUT_DIR, { recursive: true });

  // Copy public assets and inject static flag + cache-busting query params into index.html
  const buildVer = Date.now();
  const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const staticIndexHtml = indexHtml
    .replace('href="./styles.css"', `href="./styles.css?v=${buildVer}"`)
    .replace(
      '<script src="./app.js"></script>',
      `<script>window.__NEWS_HUB_STATIC__ = true;</script>\n  <script src="./app.js?v=${buildVer}"></script>`
    );
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), staticIndexHtml, 'utf8');
  fs.copyFileSync(path.join(PUBLIC_DIR, 'styles.css'), path.join(DIST_DIR, 'styles.css'));
  fs.copyFileSync(path.join(PUBLIC_DIR, 'app.js'), path.join(DIST_DIR, 'app.js'));
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '', 'utf8');

  // Query all active articles (Taiwan 21 days, International 14 days)
  const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
  const allRows = db
    .prepare(
      `SELECT * FROM articles
       WHERE (scope = 'domestic' AND published_at >= ?)
          OR (scope != 'domestic' AND published_at >= ?)
       ORDER BY published_at DESC
       LIMIT 6500`
    )
    .all(domCutoff, intlCutoff);

  const listItems = [];
  const storeRows = [];
  const fullById = new Map();

  for (const row of allRows) {
    let images = [];
    try {
      images = JSON.parse(row.images_json || '[]');
    } catch {
      images = [];
    }

    const safeSummary = row.summary && !isEntireTextInvalid(row.summary) ? stripNoiseLines(row.summary).slice(0, 320) : '';
    const safeText = row.content_text && !isEntireTextInvalid(row.content_text) ? stripNoiseLines(row.content_text) : '';
    // Skip publishing completely empty 0-char articles that only show an external link
    if (safeText.length < 25 && safeSummary.length < 25) continue;
    const staticHtml = safeText ? rewriteHtmlForStatic(row.content_html) : '';

    // Lightweight index record for instant client-side filtering & search
    listItems.push({
      id: row.id,
      url: row.url,
      title: row.title,
      summary: safeSummary,
      cover_image: row.cover_image || '',
      image_count: images.length || (row.cover_image ? 1 : 0),
      scope: row.scope,
      country_code: row.country_code,
      country_name: row.country_name,
      region: row.region,
      publisher_id: row.publisher_id,
      publisher_name: row.publisher_name,
      category: row.category,
      category_label: row.category_label,
      published_at: row.published_at,
      full_scraped: row.full_scraped,
      trend_score: row.trend_score,
    });

    fullById.set(row.id, {
      h: staticHtml,
      w: safeText.length,
      i: images,
      t: staticHtml ? '' : safeText,
      country_code: row.country_code,
    });

    // Per-article full JSON (full text + inline HTML + images)
    fs.writeFileSync(
      path.join(ARTICLES_OUT_DIR, `${row.id}.json`),
      JSON.stringify({
        id: row.id,
        url: row.url,
        title: row.title,
        summary: safeSummary,
        content_html: staticHtml,
        content_text: safeText,
        images,
        cover_image: row.cover_image || '',
        scope: row.scope,
        country_code: row.country_code,
        country_name: row.country_name,
        region: row.region,
        publisher_id: row.publisher_id,
        publisher_name: row.publisher_name,
        category: row.category,
        category_label: row.category_label,
        published_at: row.published_at,
        fetched_at: row.fetched_at,
        full_scraped: row.full_scraped,
        trend_score: row.trend_score,
      }),
      'utf8'
    );

    // Archive store record for rolling persistence across GitHub Actions runs
    storeRows.push({
      ...row,
      summary: safeSummary,
      content_text: safeText,
      content_html: staticHtml,
      extractor_v: row.full_scraped !== 0 ? 5 : 0,
    });
  }

  const now = Date.now();
  const status = getSchedulerStatus();
  status.isRunning = false;
  status.lastRunFinishedAt = status.lastRunFinishedAt || now;
  status.nextRunAt = now + 5 * 60 * 1000;
  status.totalActiveArticles = listItems.length;

  const meta = {
    categories: CATEGORIES,
    lifeSubtopics: LIFE_SUBTOPICS,
    countries: COUNTRIES,
    domesticPublishers: DOMESTIC_PUBLISHERS,
    publishersByCountry: PUBLISHERS_BY_COUNTRY,
    favoriteCountries: [],
    facets: getFacets(DOMESTIC_RETENTION_DAYS),
    status,
    generatedAt: now,
  };

  const trending = getTodayTrending();

  // Build compact hot-articles bundle (top newest overall + top newest per major country + all trending)
  // so 95%+ of clicks open in 0ms with ZERO GitHub Pages CDN round-trip!
  const hotBundle = {};
  const addHot = (id) => {
    if (!id || hotBundle[id]) return;
    const entry = fullById.get(id);
    if (!entry) return;
    hotBundle[id] = entry.t
      ? { h: entry.h, w: entry.w, i: entry.i, t: entry.t }
      : { h: entry.h, w: entry.w, i: entry.i };
  };
  // 1. All trending lead + top stories
  for (const bucket of [trending.domestic, trending.international]) {
    for (const art of bucket?.topArticles || []) addHot(art.id);
  }
  // 2. Top 260 newest articles across all countries
  for (const item of listItems.slice(0, 260)) addHot(item.id);
  // 3. Top 180 newest Taiwan articles + top 40 newest per key international country
  const perCountryQuota = { TW: 180, JP: 40, US: 40, KR: 30, HK: 25, UK: 20, DE: 20, FR: 20 };
  const perCountryCount = {};
  for (const item of listItems) {
    const quota = perCountryQuota[item.country_code];
    if (!quota) continue;
    const cur = perCountryCount[item.country_code] || 0;
    if (cur >= quota) continue;
    perCountryCount[item.country_code] = cur + 1;
    addHot(item.id);
  }

  fs.writeFileSync(path.join(DATA_OUT_DIR, 'meta.json'), JSON.stringify(meta), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'trending.json'), JSON.stringify(trending), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles.json'), JSON.stringify(listItems), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles-hot.json'), JSON.stringify(hotBundle), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles-store.json'), JSON.stringify(storeRows), 'utf8');

  console.log(
    `[BuildStatic] Done! Exported ${listItems.length} articles (full-scraped: ${listItems.filter((a) => a.full_scraped === 1).length}, hot-bundle: ${Object.keys(hotBundle).length}) to dist/`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('[BuildStatic] Fatal error:', err);
  process.exit(1);
});
