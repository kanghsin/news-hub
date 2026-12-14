const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { CATEGORIES, LIFE_SUBTOPICS, COUNTRIES, DOMESTIC_PUBLISHERS, PUBLISHERS_BY_COUNTRY } = require('../src/config/sources');
const {
  ACG_CATEGORIES,
  ACG_REGIONS,
  ACG_PUBLISHERS,
  ACG_VTUBER_AGENCIES,
  ACG_OFFICIAL_SOCIAL_LINKS,
  classifyAcgArticle,
} = require('../src/config/acgSources');
const {
  db,
  stmts,
  DOMESTIC_RETENTION_DAYS,
  INTL_RETENTION_DAYS,
  getCutoffPair,
  pruneExpired,
  getFacets,
  getAcgFacets,
} = require('../src/db/database');
const { runScrapeCycle, getSchedulerStatus } = require('../src/scraper/newsScraper');
const { getTodayTrending, getAcgTrending } = require('../src/scraper/trending');
const { classifyArticle } = require('../src/scraper/classifier');
const { cleanText, isEntireTextInvalid, stripNoiseLines } = require('../src/scraper/articleExtractor');

const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_OUT_DIR = path.join(DIST_DIR, 'data');
const CHUNKS_OUT_DIR = path.join(DATA_OUT_DIR, 'chunks');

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
 * Optionally hydrate SQLite from the previously deployed GitHub Pages snapshot
 * (prefers compact .json.gz, falls back to legacy .json) so the full 21d/14d
 * rolling archive persists across stateless GitHub Actions runs.
 */
async function hydrateFromPreviousStore() {
  const prevUrl = process.env.PREV_STORE_URL;
  if (!prevUrl) return 0;

  const gzUrl = prevUrl.endsWith('.gz') ? prevUrl : `${prevUrl}.gz`;
  const candidates = prevUrl.endsWith('.gz') ? [gzUrl] : [gzUrl, prevUrl];

  try {
    let rows = null;
    for (const candidateUrl of candidates) {
      console.log(`[BuildStatic] Checking previous archive at ${candidateUrl}...`);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      try {
        const res = await fetch(`${candidateUrl}?t=${Date.now()}`, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) {
          console.log(`[BuildStatic] Archive not found at ${candidateUrl} (HTTP ${res.status}).`);
          continue;
        }
        const rawBuf = Buffer.from(await res.arrayBuffer());
        const isGzipBytes = rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b;
        const jsonStr = isGzipBytes ? zlib.gunzipSync(rawBuf).toString('utf8') : rawBuf.toString('utf8');
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed)) {
          rows = parsed;
          console.log(
            `[BuildStatic] Loaded ${rows.length} rows (${Math.round(rawBuf.length / 1024)} KB ${isGzipBytes ? 'gzipped' : 'raw'}) from ${candidateUrl}`
          );
          break;
        }
      } catch (e) {
        clearTimeout(timer);
        console.log(`[BuildStatic] Failed fetching ${candidateUrl}: ${e.message}`);
      }
    }

    if (!Array.isArray(rows)) return 0;

    const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
    const removedBlockedPubs = new Set(['zeit', 'nyt', 'sky_uk', 'marketwatch', 'lemonde']);
    let restored = 0;
    db.exec('BEGIN');
    try {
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

        // Re-classify so newly added categories apply immediately to archived articles (keep ACG scope isolated)
        const { category, categoryLabel } = r.scope === 'acg'
          ? classifyAcgArticle({
              title: cleanedTitle,
              summary: cleanedSummary,
              contentText: cleanedText,
              defaultCategory: r.category || 'game',
              isSocialFeed: r.category === 'social',
            })
          : classifyArticle({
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
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }
    console.log(`[BuildStatic] Restored ${restored} articles from previous archive.`);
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
  fs.mkdirSync(CHUNKS_OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '', 'utf8');

  // Query all active general news articles within retention window (Taiwan 21 days, International 14 days; safety ceiling 25,000)
  const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
  const allRows = db
    .prepare(
      `SELECT * FROM articles
       WHERE (scope = 'domestic' AND published_at >= ?)
          OR (scope = 'international' AND published_at >= ?)
       ORDER BY published_at DESC
       LIMIT 25000`
    )
    .all(domCutoff, intlCutoff);

  const acgRows = db
    .prepare(
      `SELECT * FROM articles
       WHERE scope = 'acg' AND published_at >= ?
       ORDER BY published_at DESC
       LIMIT 6000`
    )
    .all(intlCutoff);

  const CHUNK_SIZE = 80;
  const listItems = [];
  const storeRows = [];
  const fullById = new Map();
  const chunks = [];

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

    const itemIdx = listItems.length;
    const chunkIdx = Math.floor(itemIdx / CHUNK_SIZE);

    // Lightweight index record for instant client-side filtering & search (compact summary + chunk pointer)
    listItems.push({
      id: row.id,
      c: chunkIdx,
      url: row.url,
      title: row.title,
      summary: safeSummary.slice(0, 110),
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

    const compactFull = staticHtml
      ? { h: staticHtml, w: safeText.length, i: images }
      : { h: '', w: safeText.length, i: images, t: safeText };

    fullById.set(row.id, compactFull);
    if (!chunks[chunkIdx]) chunks[chunkIdx] = {};
    chunks[chunkIdx][row.id] = compactFull;

    // Archive store record for rolling persistence across GitHub Actions runs
    storeRows.push({
      ...row,
      summary: safeSummary,
      content_text: safeText,
      content_html: staticHtml,
      extractor_v: row.full_scraped !== 0 ? 5 : 0,
    });
  }

  // Write 60-article recency chunks (~55KB gzipped each) instead of 6,500 individual cold files
  for (let idx = 0; idx < chunks.length; idx++) {
    fs.writeFileSync(path.join(CHUNKS_OUT_DIR, `c${idx}.json`), JSON.stringify(chunks[idx] || {}), 'utf8');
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

  // 1. Tiny initial list (~220 items, ~28KB gzipped) so first page renders in <400ms on mobile!
  const initialSet = new Set();
  const initialItems = [];
  const listById = new Map(listItems.map((it) => [it.id, it]));
  const addInitial = (item) => {
    if (!item || initialSet.has(item.id)) return;
    initialSet.add(item.id);
    initialItems.push(item);
  };
  for (const bucket of [trending.domestic, trending.international]) {
    for (const art of bucket?.topArticles || []) addInitial(listById.get(art.id));
  }
  for (const item of listItems.slice(0, 60)) addInitial(item);
  const initQuota = { TW: 36, JP: 24, US: 24, KR: 16, HK: 16, UK: 12, DE: 12, FR: 12, CA: 10, AU: 10, SG: 10, MY: 8, IN: 8, INTL: 12 };
  const initCount = {};
  for (const item of listItems) {
    const q = initQuota[item.country_code];
    if (!q) continue;
    const cur = initCount[item.country_code] || 0;
    if (cur >= q) continue;
    initCount[item.country_code] = cur + 1;
    addInitial(item);
  }
  initialItems.sort((a, b) => b.published_at - a.published_at);

  // 2. Compact hot-articles full-content bundle (~120KB gzipped) for 0ms instant click open!
  const hotBundle = {};
  const addHot = (id) => {
    if (!id || hotBundle[id]) return;
    const entry = fullById.get(id);
    if (entry) hotBundle[id] = entry;
  };
  for (const item of initialItems.slice(0, 150)) addHot(item.id);
  for (const bucket of [trending.domestic, trending.international]) {
    for (const art of bucket?.topArticles || []) addHot(art.id);
  }

  // 3. Inline styles.css + app.js + initial boot payload (meta + trending + top 140 articles + top 36 full bodies)
  // directly into dist/index.html so the ENTIRE homepage & top articles load in ONE SINGLE ~110KB gzipped HTTP request (<1s)!
  const inlineHot = {};
  const addInlineHot = (id) => {
    if (!id || inlineHot[id]) return;
    const entry = fullById.get(id);
    if (entry) inlineHot[id] = entry;
  };
  for (const bucket of [trending.domestic, trending.international]) {
    for (const art of (bucket?.topArticles || []).slice(0, 8)) addInlineHot(art.id);
  }
  for (const item of initialItems.slice(0, 24)) addInlineHot(item.id);
  for (const item of initialItems.filter((i) => i.country_code === 'TW').slice(0, 16)) addInlineHot(item.id);

  const safeJsonForScript = (obj) =>
    JSON.stringify(obj)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

  const bootPayload = {
    meta,
    trending,
    initialArticles: initialItems,
    inlineHot,
  };

  const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const stylesCss = fs.readFileSync(path.join(PUBLIC_DIR, 'styles.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8').replace(/<\/script>/gi, '<\\/script>');

  const staticIndexHtml = indexHtml
    .replace('<link rel="stylesheet" href="./styles.css" />', `<style>${stylesCss}</style>`)
    .replace(
      '<script src="./app.js"></script>',
      `<script>window.__NEWS_HUB_STATIC__ = true; window.__NEWS_HUB_BOOT__ = ${safeJsonForScript(bootPayload)};</script>\n  <script>${appJs}</script>`
    );

  // Build dedicated ACG static index, chunks (60 per chunk), and metadata (isolated from main news boot)
  const ACG_CHUNK_SIZE = 60;
  const acgListItems = [];
  const acgChunks = [];
  for (const row of acgRows) {
    let images = [];
    try {
      images = JSON.parse(row.images_json || '[]');
    } catch {
      images = [];
    }
    const safeSummary = row.summary && !isEntireTextInvalid(row.summary) ? stripNoiseLines(row.summary).slice(0, 320) : '';
    const safeText = row.content_text && !isEntireTextInvalid(row.content_text) ? stripNoiseLines(row.content_text) : '';
    if (safeText.length < 15 && safeSummary.length < 15) continue;
    const staticHtml = safeText ? rewriteHtmlForStatic(row.content_html) : '';

    const acgIdx = acgListItems.length;
    const acgChunkIdx = Math.floor(acgIdx / ACG_CHUNK_SIZE);

    acgListItems.push({
      id: row.id,
      c: `acg-${acgChunkIdx}`,
      url: row.url,
      title: row.title,
      summary: safeSummary.slice(0, 120),
      cover_image: row.cover_image || '',
      image_count: images.length || (row.cover_image ? 1 : 0),
      scope: 'acg',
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

    const compactFull = staticHtml
      ? { h: staticHtml, w: safeText.length, i: images }
      : { h: '', w: safeText.length, i: images, t: safeText };

    if (!acgChunks[acgChunkIdx]) acgChunks[acgChunkIdx] = {};
    acgChunks[acgChunkIdx][row.id] = compactFull;

    storeRows.push({
      ...row,
      summary: safeSummary,
      content_text: safeText,
      content_html: staticHtml,
      extractor_v: row.full_scraped !== 0 ? 5 : 0,
    });
  }

  for (let idx = 0; idx < acgChunks.length; idx++) {
    fs.writeFileSync(path.join(CHUNKS_OUT_DIR, `acg-${idx}.json`), JSON.stringify(acgChunks[idx] || {}), 'utf8');
  }

  const acgMeta = {
    categories: ACG_CATEGORIES,
    regions: ACG_REGIONS,
    publishers: ACG_PUBLISHERS,
    vtuberAgencies: ACG_VTUBER_AGENCIES,
    officialSocialLinks: ACG_OFFICIAL_SOCIAL_LINKS,
    facets: getAcgFacets(INTL_RETENTION_DAYS),
    trending: getAcgTrending(),
    generatedAt: now,
  };

  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), staticIndexHtml, 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'meta.json'), JSON.stringify(meta), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'trending.json'), JSON.stringify(trending), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles-initial.json'), JSON.stringify(initialItems), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles.json'), JSON.stringify(listItems), 'utf8');
  fs.writeFileSync(path.join(CHUNKS_OUT_DIR, 'hot.json'), JSON.stringify(hotBundle), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'acg-meta.json'), JSON.stringify(acgMeta), 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'acg-articles.json'), JSON.stringify(acgListItems), 'utf8');

  // Store rolling archive as gzipped JSON (~75% smaller than raw JSON, keeps GitHub Pages tiny even at 20,000+ articles)
  const storeGz = zlib.gzipSync(Buffer.from(JSON.stringify(storeRows)), { level: 6 });
  fs.writeFileSync(path.join(DATA_OUT_DIR, 'articles-store.json.gz'), storeGz);

  console.log(
    `[BuildStatic] Done! Exported ${listItems.length} general + ${acgListItems.length} ACG articles (chunks: ${chunks.length}+${acgChunks.length}, htmlKB: ${Math.round(staticIndexHtml.length / 1024)}, storeGzMB: ${(storeGz.length / 1048576).toFixed(2)}, full-scraped: ${listItems.filter((a) => a.full_scraped === 1).length}) to dist/`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('[BuildStatic] Fatal error:', err);
  process.exit(1);
});
