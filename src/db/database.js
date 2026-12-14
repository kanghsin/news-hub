const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { LIFE_SUBTOPICS } = require('../config/sources');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'news.db');
const DOMESTIC_RETENTION_DAYS = 21;
const INTL_RETENTION_DAYS = 14;
const RETENTION_DAYS = DOMESTIC_RETENTION_DAYS;
const DOMESTIC_RETENTION_MS = DOMESTIC_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const INTL_RETENTION_MS = INTL_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const RETENTION_MS = DOMESTIC_RETENTION_MS;

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    url TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    summary TEXT DEFAULT '',
    content_html TEXT DEFAULT '',
    content_text TEXT DEFAULT '',
    images_json TEXT DEFAULT '[]',
    cover_image TEXT DEFAULT '',
    scope TEXT NOT NULL,
    country_code TEXT NOT NULL,
    country_name TEXT NOT NULL,
    region TEXT NOT NULL,
    publisher_id TEXT NOT NULL,
    publisher_name TEXT NOT NULL,
    category TEXT NOT NULL,
    category_label TEXT NOT NULL,
    published_at INTEGER NOT NULL,
    fetched_at INTEGER NOT NULL,
    full_scraped INTEGER DEFAULT 0,
    trend_score REAL DEFAULT 0,
    keywords_json TEXT DEFAULT '[]'
  );

  CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_scope ON articles(scope, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_country ON articles(country_code, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_publisher ON articles(publisher_id, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_articles_trend ON articles(scope, trend_score DESC);

  CREATE TABLE IF NOT EXISTS favorite_countries (
    country_code TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scrape_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    status TEXT NOT NULL,
    new_articles INTEGER DEFAULT 0,
    updated_articles INTEGER DEFAULT 0,
    pruned_articles INTEGER DEFAULT 0,
    error_message TEXT DEFAULT ''
  );
`);

// Seed default favorite countries if table is completely empty? No — let user choose freely, or start empty with a clear UI prompt.

const stmts = {
  getArticleById: db.prepare('SELECT * FROM articles WHERE id = ?'),
  getArticleByUrl: db.prepare('SELECT id, full_scraped, cover_image, content_text FROM articles WHERE url = ?'),
  insertArticle: db.prepare(`
    INSERT OR IGNORE INTO articles (
      id, url, title, summary, content_html, content_text, images_json, cover_image,
      scope, country_code, country_name, region, publisher_id, publisher_name,
      category, category_label, published_at, fetched_at, full_scraped, trend_score, keywords_json
    ) VALUES (
      @id, @url, @title, @summary, @content_html, @content_text, @images_json, @cover_image,
      @scope, @country_code, @country_name, @region, @publisher_id, @publisher_name,
      @category, @category_label, @published_at, @fetched_at, @full_scraped, @trend_score, @keywords_json
    )
  `),
  updateFullContent: db.prepare(`
    UPDATE articles
    SET content_html = @content_html,
        content_text = @content_text,
        summary = CASE WHEN length(@summary) > length(summary) THEN @summary ELSE summary END,
        images_json = @images_json,
        cover_image = CASE WHEN @cover_image != '' THEN @cover_image ELSE cover_image END,
        full_scraped = @full_scraped,
        category = @category,
        category_label = @category_label,
        keywords_json = @keywords_json
    WHERE id = @id
  `),
  updateTrendScore: db.prepare('UPDATE articles SET trend_score = ?, keywords_json = ? WHERE id = ?'),
  pruneOldArticles: db.prepare(`
    DELETE FROM articles
    WHERE (scope = 'domestic' AND published_at < ?)
       OR (scope != 'domestic' AND published_at < ?)
  `),
  getFavoriteCountries: db.prepare('SELECT country_code, created_at FROM favorite_countries ORDER BY created_at ASC'),
  addFavoriteCountry: db.prepare('INSERT OR IGNORE INTO favorite_countries (country_code, created_at) VALUES (?, ?)'),
  removeFavoriteCountry: db.prepare('DELETE FROM favorite_countries WHERE country_code = ?'),
  insertRun: db.prepare('INSERT INTO scrape_runs (started_at, status) VALUES (?, ?)'),
  finishRun: db.prepare(`
    UPDATE scrape_runs
    SET finished_at = ?, status = ?, new_articles = ?, updated_articles = ?, pruned_articles = ?, error_message = ?
    WHERE id = ?
  `),
  getLastRuns: db.prepare('SELECT * FROM scrape_runs ORDER BY id DESC LIMIT 10'),
  getPendingScrape: db.prepare(`
    SELECT id, url, title, summary, publisher_id, category, scope, published_at
    FROM articles
    WHERE full_scraped = 0
      AND ((scope = 'domestic' AND published_at >= ?) OR (scope != 'domestic' AND published_at >= ?))
    ORDER BY published_at DESC
    LIMIT ?
  `),
  deleteArticleById: db.prepare('DELETE FROM articles WHERE id = ?'),
  deleteEmptyFailed: db.prepare(`
    DELETE FROM articles
    WHERE full_scraped = -1
      AND length(trim(coalesce(content_text, ''))) < 25
      AND length(trim(coalesce(summary, ''))) < 25
  `),
  countAllActive: db.prepare(`
    SELECT COUNT(*) as total FROM articles
    WHERE (scope = 'domestic' AND published_at >= ?)
       OR (scope = 'international' AND published_at >= ?)
  `),
  countAllAcg: db.prepare(`
    SELECT COUNT(*) as total FROM articles
    WHERE scope = 'acg' AND published_at >= ?
  `),
  getLatestFetched: db.prepare(`
    SELECT id, title, summary, country_code, country_name, publisher_name, category, category_label, published_at, fetched_at
    FROM articles
    WHERE (scope = 'domestic' AND published_at >= ?)
       OR (scope = 'international' AND published_at >= ?)
    ORDER BY fetched_at DESC, published_at DESC
    LIMIT ?
  `),
};

function getCutoffPair(days = DOMESTIC_RETENTION_DAYS) {
  const safeDays = Math.max(Number(days) || DOMESTIC_RETENTION_DAYS, 1);
  const now = Date.now();
  const domDays = Math.min(safeDays, DOMESTIC_RETENTION_DAYS);
  const intlDays = Math.min(safeDays, INTL_RETENTION_DAYS);
  return {
    domCutoff: now - domDays * 24 * 60 * 60 * 1000,
    intlCutoff: now - intlDays * 24 * 60 * 60 * 1000,
  };
}

function getCutoffMs(days = DOMESTIC_RETENTION_DAYS) {
  return Date.now() - Math.min(days, DOMESTIC_RETENTION_DAYS) * 24 * 60 * 60 * 1000;
}

function pruneExpired() {
  const { domCutoff, intlCutoff } = getCutoffPair(DOMESTIC_RETENTION_DAYS);
  const info = stmts.pruneOldArticles.run(domCutoff, intlCutoff);
  return Number(info.changes || 0);
}

function getFavoriteCountryCodes() {
  return stmts.getFavoriteCountries.all().map((r) => r.country_code);
}

function toggleFavoriteCountry(countryCode) {
  const existing = getFavoriteCountryCodes();
  if (existing.includes(countryCode)) {
    stmts.removeFavoriteCountry.run(countryCode);
    return { favorited: false, favorites: getFavoriteCountryCodes() };
  }
  stmts.addFavoriteCountry.run(countryCode, Date.now());
  return { favorited: true, favorites: getFavoriteCountryCodes() };
}

function queryArticles(opts = {}) {
  const {
    scope = 'all',
    country = 'all',
    region = 'all',
    category = 'all',
    lifeSubtopic = 'all',
    publisher = 'all',
    favoritesOnly = false,
    days = DOMESTIC_RETENTION_DAYS,
    q = '',
    sort = 'latest',
    page = 1,
    limit = 24,
  } = opts;

  const { domCutoff, intlCutoff } = getCutoffPair(days);
  const where = [];
  const params = [];

  if (scope === 'acg') {
    where.push("scope = 'acg' AND published_at >= ?");
    params.push(intlCutoff);
  } else {
    where.push("((scope = 'domestic' AND published_at >= ?) OR (scope = 'international' AND published_at >= ?))");
    params.push(domCutoff, intlCutoff);
    if (scope === 'domestic' || scope === 'international') {
      where.push('scope = ?');
      params.push(scope);
    }
  }

  if (favoritesOnly) {
    const favs = getFavoriteCountryCodes();
    if (favs.length === 0) {
      return { items: [], total: 0, page, limit, totalPages: 0 };
    }
    where.push(`country_code IN (${favs.map(() => '?').join(',')})`);
    params.push(...favs);
  } else if (country && country !== 'all') {
    const codes = String(country).split(',').map((s) => s.trim()).filter(Boolean);
    if (codes.length === 1) {
      where.push('country_code = ?');
      params.push(codes[0]);
    } else if (codes.length > 1) {
      where.push(`country_code IN (${codes.map(() => '?').join(',')})`);
      params.push(...codes);
    }
  }

  if (region && region !== 'all') {
    where.push('region = ?');
    params.push(region);
  }

  const whereWithoutCategory = [...where];
  const paramsWithoutCategory = [...params];

  if (category && category !== 'all') {
    where.push('category = ?');
    params.push(category);
  }

  if (lifeSubtopic && lifeSubtopic !== 'all') {
    const sub = LIFE_SUBTOPICS.find((s) => s.id === lifeSubtopic);
    if (sub && sub.keywords.length > 0) {
      const orClauses = sub.keywords.map(() => '(title LIKE ? OR summary LIKE ?)');
      where.push(`(${orClauses.join(' OR ')})`);
      for (const kw of sub.keywords) {
        const like = `%${kw}%`;
        params.push(like, like);
      }
    }
  }

  if (publisher && publisher !== 'all') {
    where.push('publisher_id = ?');
    params.push(publisher);
    whereWithoutCategory.push('publisher_id = ?');
    paramsWithoutCategory.push(publisher);
  }

  if (q && q.trim()) {
    const like = `%${q.trim()}%`;
    const qClause = '(title LIKE ? OR summary LIKE ? OR content_text LIKE ? OR publisher_name LIKE ?)';
    where.push(qClause);
    params.push(like, like, like, like);
    whereWithoutCategory.push(qClause);
    paramsWithoutCategory.push(like, like, like, like);
  }

  const whereSql = where.join(' AND ');
  const whereNoCatSql = whereWithoutCategory.join(' AND ');
  const orderSql = sort === 'trending'
    ? 'trend_score DESC, published_at DESC'
    : 'published_at DESC';

  const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  const countRow = db.prepare(`SELECT COUNT(*) as cnt FROM articles WHERE ${whereSql}`).get(...params);
  const total = Number(countRow ? countRow.cnt : 0);

  const catFacetRows = db
    .prepare(`SELECT category, COUNT(*) as count FROM articles WHERE ${whereNoCatSql} GROUP BY category`)
    .all(...paramsWithoutCategory);
  const categoryCounts = Object.fromEntries(catFacetRows.map((r) => [r.category, Number(r.count)]));
  const categoryTotal = catFacetRows.reduce((acc, r) => acc + Number(r.count), 0);

  const rows = db.prepare(`
    SELECT id, url, title, summary, cover_image, images_json, scope, country_code, country_name,
           region, publisher_id, publisher_name, category, category_label, published_at,
           fetched_at, full_scraped, trend_score, length(content_text) as content_length
    FROM articles
    WHERE ${whereSql}
    ORDER BY ${orderSql}
    LIMIT ? OFFSET ?
  `).all(...params, safeLimit, offset);

  const items = rows.map((r) => {
    let imageCount = 0;
    try {
      const arr = JSON.parse(r.images_json || '[]');
      imageCount = Array.isArray(arr) ? arr.length : 0;
    } catch {
      imageCount = r.cover_image ? 1 : 0;
    }
    return {
      ...r,
      image_count: imageCount,
      images_json: undefined,
    };
  });

  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.ceil(total / safeLimit),
    categoryCounts,
    categoryTotal,
  };
}

function getFacets(days = DOMESTIC_RETENTION_DAYS) {
  const { domCutoff, intlCutoff } = getCutoffPair(days);
  const activeCond = "((scope = 'domestic' AND published_at >= ?) OR (scope = 'international' AND published_at >= ?))";

  const byScope = db.prepare(`
    SELECT scope, COUNT(*) as count FROM articles WHERE ${activeCond} GROUP BY scope
  `).all(domCutoff, intlCutoff);

  const byCountry = db.prepare(`
    SELECT country_code, country_name, region, scope, COUNT(*) as count
    FROM articles WHERE ${activeCond}
    GROUP BY country_code
    ORDER BY count DESC
  `).all(domCutoff, intlCutoff);

  const byCategory = db.prepare(`
    SELECT category, category_label, COUNT(*) as count
    FROM articles WHERE ${activeCond}
    GROUP BY category
    ORDER BY count DESC
  `).all(domCutoff, intlCutoff);

  const byDomesticPublisher = db.prepare(`
    SELECT publisher_id, publisher_name, COUNT(*) as count
    FROM articles
    WHERE scope = 'domestic' AND published_at >= ?
    GROUP BY publisher_id
    ORDER BY count DESC
  `).all(domCutoff);

  const byPublisherByCountry = db.prepare(`
    SELECT country_code, publisher_id, publisher_name, COUNT(*) as count
    FROM articles
    WHERE ${activeCond}
    GROUP BY country_code, publisher_id
    ORDER BY count DESC
  `).all(domCutoff, intlCutoff);

  const byRegion = db.prepare(`
    SELECT region, COUNT(*) as count
    FROM articles WHERE ${activeCond}
    GROUP BY region
    ORDER BY count DESC
  `).all(domCutoff, intlCutoff);

  return {
    byScope,
    byCountry,
    byCategory,
    byDomesticPublisher,
    byPublisherByCountry,
    byRegion,
  };
}

function getAcgFacets(days = INTL_RETENTION_DAYS) {
  const { intlCutoff } = getCutoffPair(days);
  const byCategory = db.prepare(`
    SELECT category, category_label, COUNT(*) as count
    FROM articles WHERE scope = 'acg' AND published_at >= ?
    GROUP BY category ORDER BY count DESC
  `).all(intlCutoff);

  const byRegion = db.prepare(`
    SELECT country_code, country_name, COUNT(*) as count
    FROM articles WHERE scope = 'acg' AND published_at >= ?
    GROUP BY country_code ORDER BY count DESC
  `).all(intlCutoff);

  const byPublisher = db.prepare(`
    SELECT publisher_id, publisher_name, country_code, COUNT(*) as count
    FROM articles WHERE scope = 'acg' AND published_at >= ?
    GROUP BY publisher_id ORDER BY count DESC
  `).all(intlCutoff);

  const totalRow = stmts.countAllAcg.get(intlCutoff);
  return {
    total: Number(totalRow ? totalRow.total : 0),
    byCategory,
    byRegion,
    byPublisher,
  };
}

function getRecentForTrending(scope, hours = 48) {
  const since = Date.now() - hours * 60 * 60 * 1000;
  let rows = db.prepare(`
    SELECT id, url, title, summary, cover_image, images_json, scope, country_code, country_name,
           region, publisher_id, publisher_name, category, category_label, published_at,
           full_scraped, trend_score, keywords_json, length(content_text) as content_length
    FROM articles
    WHERE scope = ? AND published_at >= ?
    ORDER BY published_at DESC
    LIMIT 2500
  `).all(scope, since);

  if (rows.length < 10) {
    const fallbackSince = Date.now() - 7 * 24 * 60 * 60 * 1000;
    rows = db.prepare(`
      SELECT id, url, title, summary, cover_image, images_json, scope, country_code, country_name,
             region, publisher_id, publisher_name, category, category_label, published_at,
             full_scraped, trend_score, keywords_json, length(content_text) as content_length
      FROM articles
      WHERE scope = ? AND published_at >= ?
      ORDER BY published_at DESC
      LIMIT 2500
    `).all(scope, fallbackSince);
  }
  return rows;
}

function getRecentForCategoryTrending(category, hours = 48) {
  const since = Date.now() - hours * 60 * 60 * 1000;
  let rows = db.prepare(`
    SELECT id, url, title, summary, cover_image, images_json, scope, country_code, country_name,
           region, publisher_id, publisher_name, category, category_label, published_at,
           full_scraped, trend_score, keywords_json, length(content_text) as content_length
    FROM articles
    WHERE category = ? AND published_at >= ?
    ORDER BY published_at DESC
    LIMIT 240
  `).all(category, since);

  if (rows.length < 8) {
    const fallbackSince = Date.now() - 7 * 24 * 60 * 60 * 1000;
    rows = db.prepare(`
      SELECT id, url, title, summary, cover_image, images_json, scope, country_code, country_name,
             region, publisher_id, publisher_name, category, category_label, published_at,
             full_scraped, trend_score, keywords_json, length(content_text) as content_length
      FROM articles
      WHERE category = ? AND published_at >= ?
      ORDER BY published_at DESC
      LIMIT 240
    `).all(category, fallbackSince);
  }
  return rows;
}

module.exports = {
  db,
  stmts,
  DOMESTIC_RETENTION_DAYS,
  INTL_RETENTION_DAYS,
  DOMESTIC_RETENTION_MS,
  INTL_RETENTION_MS,
  RETENTION_DAYS,
  RETENTION_MS,
  getCutoffPair,
  getCutoffMs,
  pruneExpired,
  getFavoriteCountryCodes,
  toggleFavoriteCountry,
  queryArticles,
  getFacets,
  getAcgFacets,
  getRecentForTrending,
  getRecentForCategoryTrending,
};
