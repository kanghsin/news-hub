const path = require('node:path');
const dns = require('node:dns').promises;
const net = require('node:net');
const express = require('express');
const { CATEGORIES, LIFE_SUBTOPICS, COUNTRIES, COUNTRY_MAP, DOMESTIC_PUBLISHERS, PUBLISHERS_BY_COUNTRY } = require('./config/sources');
const { ACG_CATEGORIES, ACG_REGIONS, ACG_PUBLISHERS, ACG_VTUBER_AGENCIES, ACG_OFFICIAL_SOCIAL_LINKS } = require('./config/acgSources');
const {
  stmts,
  INTL_RETENTION_DAYS,
  getFavoriteCountryCodes,
  toggleFavoriteCountry,
  queryArticles,
  getFacets,
  getAcgFacets,
} = require('./db/database');
const {
  runScrapeCycle,
  scrapeFullArticleRecord,
  startScheduler,
  getSchedulerStatus,
} = require('./scraper/newsScraper');
const { getTodayTrending, getAcgTrending } = require('./scraper/trending');
const { USER_AGENT } = require('./scraper/articleExtractor');

const PORT = Number(process.env.PORT || 3456);
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Basic SSRF protection for image proxy
function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return false;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

app.get('/api/meta', (req, res) => {
  try {
    const days = Number(req.query.days) || 21;
    const facets = getFacets(days);
    const favoriteCountries = getFavoriteCountryCodes();
    const status = getSchedulerStatus();
    res.json({
      categories: CATEGORIES,
      lifeSubtopics: LIFE_SUBTOPICS,
      countries: COUNTRIES,
      domesticPublishers: DOMESTIC_PUBLISHERS,
      publishersByCountry: PUBLISHERS_BY_COUNTRY,
      favoriteCountries,
      facets,
      status,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/trending', (req, res) => {
  try {
    const data = getTodayTrending();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== ACG / GAMING / ANIME / VTUBER MODE API ====================
app.get('/api/acg/meta', (req, res) => {
  try {
    res.json({
      categories: ACG_CATEGORIES,
      regions: ACG_REGIONS,
      publishers: ACG_PUBLISHERS,
      vtuberAgencies: ACG_VTUBER_AGENCIES,
      officialSocialLinks: ACG_OFFICIAL_SOCIAL_LINKS,
      facets: getAcgFacets(INTL_RETENTION_DAYS),
      trending: getAcgTrending(),
      generatedAt: Date.now(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/acg/articles', (req, res) => {
  try {
    const result = queryArticles({
      scope: 'acg',
      country: req.query.country || 'all',
      category: req.query.category || 'all',
      publisher: req.query.publisher || 'all',
      days: Number(req.query.days) || INTL_RETENTION_DAYS,
      q: req.query.q || '',
      sort: req.query.sort || 'latest',
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 24,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/articles', (req, res) => {
  try {
    const result = queryArticles({
      scope: req.query.scope || 'all',
      country: req.query.country || 'all',
      region: req.query.region || 'all',
      category: req.query.category || 'all',
      lifeSubtopic: req.query.lifeSubtopic || 'all',
      publisher: req.query.publisher || 'all',
      favoritesOnly: req.query.favoritesOnly === '1' || req.query.favoritesOnly === 'true',
      days: Number(req.query.days) || 21,
      q: req.query.q || '',
      sort: req.query.sort || 'latest',
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 24,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/articles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    let row = stmts.getArticleById.get(id);
    if (!row) {
      return res.status(404).json({ error: 'Article not found' });
    }

    // On-demand full article extraction ONLY when explicitly requested or never scraped yet (with 4.5s guard so clicks never hang)
    if (forceRefresh || row.full_scraped === 0) {
      await Promise.race([
        scrapeFullArticleRecord(row),
        new Promise((resolve) => setTimeout(resolve, 4500)),
      ]);
      row = stmts.getArticleById.get(id) || row;
    }

    let images = [];
    try {
      images = JSON.parse(row.images_json || '[]');
    } catch {
      images = [];
    }

    res.json({
      ...row,
      images,
      images_json: undefined,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/favorites/countries', (req, res) => {
  res.json({ favorites: getFavoriteCountryCodes() });
});

app.post('/api/favorites/countries/:code/toggle', (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  if (!COUNTRY_MAP[code]) {
    return res.status(400).json({ error: `Unknown country code: ${code}` });
  }
  const result = toggleFavoriteCountry(code);
  res.json(result);
});

app.get('/api/status', (req, res) => {
  res.json(getSchedulerStatus());
});

app.post('/api/scrape/trigger', (req, res) => {
  const status = getSchedulerStatus();
  if (status.isRunning) {
    return res.json({ started: false, message: '目前正在抓取新聞中，請稍候...', status });
  }
  runScrapeCycle('manual').catch((e) => console.error('[Scraper] Manual trigger error:', e));
  res.json({ started: true, message: '已啟動最新新聞抓取任務', status: getSchedulerStatus() });
});

app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) return res.status(400).end();

  let parsed;
  try {
    parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return res.status(400).end();
    }
  } catch {
    return res.status(400).end();
  }

  try {
    const hostname = parsed.hostname;
    if (hostname === 'localhost' || hostname.endsWith('.local')) {
      return res.status(403).end();
    }
    if (net.isIP(hostname)) {
      if (isPrivateIp(hostname)) return res.status(403).end();
    } else {
      const resolved = await dns.lookup(hostname);
      if (isPrivateIp(resolved.address)) return res.status(403).end();
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(parsed.href, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        Referer: parsed.origin + '/',
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      return res.status(upstream.status).end();
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      return res.status(415).end();
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

// Fallback to SPA index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n=======================================================`);
  console.log(`  📰 全球脈動新聞觀測站 (PulseNews) 已啟動！`);
  console.log(`  🌐 網址: http://localhost:${PORT}`);
  console.log(`  ⏱️  自動排程: 每 5 分鐘自動抓取國內外最新新聞`);
  console.log(`  📅 資料範圍: 台灣保留 21 天內 / 國外保留 14 天內新聞與全文圖片`);
  console.log(`=======================================================\n`);
  startScheduler();
});
