const { getRecentForTrending, getRecentForCategoryTrending, stmts } = require('../db/database');
const { extractKeywords } = require('./classifier');

const HIGH_IMPACT_TERMS = [
  '三讀', '釋憲', '違憲', '修法', '法條', '立法院', '總統', '行政院', '颱風', '地震', '豪雨',
  '台股', '美股', '台積電', '聯準會', '降息', '升息', '關稅', '央行', '匯率', '通膨', 'AI',
  '輝達', '停火', '戰爭', '大選', '選舉', '判決', '起訴', '羈押', '晶片', '半導體',
  'fed', 'tariff', 'election', 'supreme court', 'war', 'ceasefire', 'quake', 'typhoon',
  'trump', 'nvidia', 'inflation', 'recession', 'crash', 'strike', 'summit', 'sanctions',
];

function parseKeywords(row) {
  return extractKeywords(row.title, row.summary);
}

function titleSimilarity(a, b) {
  const sa = new Set(a.toLowerCase().replace(/[^\u4e00-\u9fffa-z0-9]/g, '').split(''));
  const sb = new Set(b.toLowerCase().replace(/[^\u4e00-\u9fffa-z0-9]/g, '').split(''));
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const ch of sa) {
    if (sb.has(ch)) inter++;
  }
  return inter / Math.min(sa.size, sb.size);
}

function computeTrendingFromRows(rows, persist = false) {
  const now = Date.now();

  if (!rows.length) {
    return { hotTopics: [], articles: [] };
  }

  // Build inverted index: keyword -> { articles: Set, publishers: Set }
  const kwStats = new Map();
  const rowKeywords = new Map();

  for (const row of rows) {
    const kws = parseKeywords(row);
    rowKeywords.set(row.id, kws);
    for (const kw of kws) {
      if (!kwStats.has(kw)) {
        kwStats.set(kw, { articles: new Set(), publishers: new Set() });
      }
      const stat = kwStats.get(kw);
      stat.articles.add(row.id);
      stat.publishers.add(row.publisher_id);
    }
  }

  // Filter out overly generic 1-publisher-only or noise keywords, rank hot topics
  const hotTopics = [];
  for (const [keyword, stat] of kwStats.entries()) {
    if (keyword.length < 2) continue;
    const pubCount = stat.publishers.size;
    const artCount = stat.articles.size;
    if (artCount < 2) continue;

    // Prefer keywords reported across multiple publishers or high article clusters
    const topicScore = pubCount * 3.5 + artCount * 1.4 + (keyword.length >= 3 ? 1.2 : 0);
    hotTopics.push({
      keyword,
      articleCount: artCount,
      publisherCount: pubCount,
      score: topicScore,
    });
  }

  hotTopics.sort((a, b) => b.score - a.score);

  // Deduplicate substring topics (e.g. keep '台積電' instead of both '台積' and '台積電')
  const selectedTopics = [];
  for (const t of hotTopics) {
    const isSub = selectedTopics.some(
      (s) => s.keyword.includes(t.keyword) || t.keyword.includes(s.keyword)
    );
    if (!isSub) {
      selectedTopics.push({
        keyword: t.keyword,
        articleCount: t.articleCount,
        publisherCount: t.publisherCount,
      });
    }
    if (selectedTopics.length >= 10) break;
  }

  // Score each article
  const scored = rows.map((row) => {
    const kws = rowKeywords.get(row.id) || [];
    const ageHours = Math.max(0, (now - row.published_at) / (1000 * 60 * 60));
    const recency = Math.exp(-ageHours / 22); // Strong preference for today's stories

    let topicHeat = 0;
    let topKeyword = '';
    let maxPubs = 1;
    for (const kw of kws) {
      const stat = kwStats.get(kw);
      if (!stat) continue;
      const w = (stat.publishers.size - 1) * 3.2 + Math.min(stat.articles.size, 8) * 0.8;
      if (w > topicHeat) {
        topicHeat = w;
        topKeyword = kw;
        maxPubs = Math.max(maxPubs, stat.publishers.size);
      }
    }

    const titleLower = row.title.toLowerCase();
    let impactBonus = 0;
    for (const term of HIGH_IMPACT_TERMS) {
      if (titleLower.includes(term.toLowerCase())) {
        impactBonus += 2.2;
      }
    }
    impactBonus = Math.min(impactBonus, 7.5);

    const mediaBonus = (row.cover_image ? 2.5 : 0) + (row.full_scraped ? 1.5 : 0);
    const totalScore = Number(((topicHeat + impactBonus + 3.0) * (0.45 + 0.85 * recency) + mediaBonus).toFixed(2));

    if (persist) {
      stmts.updateTrendScore.run(totalScore, JSON.stringify(kws), row.id);
    }

    let imageCount = 0;
    try {
      const arr = JSON.parse(row.images_json || '[]');
      imageCount = Array.isArray(arr) ? arr.length : 0;
    } catch {
      imageCount = row.cover_image ? 1 : 0;
    }

    return {
      ...row,
      images_json: undefined,
      image_count: imageCount,
      trend_score: totalScore,
      trend_topic: topKeyword,
      cross_publisher_count: maxPubs,
    };
  });

  scored.sort((a, b) => b.trend_score - a.trend_score || b.published_at - a.published_at);

  // Pick diverse top stories (avoid duplicate coverage of the exact same headline)
  const topArticles = [];
  for (const item of scored) {
    const tooSimilar = topArticles.some((picked) => titleSimilarity(picked.title, item.title) > 0.62);
    if (!tooSimilar) {
      topArticles.push(item);
    }
    if (topArticles.length >= 8) break;
  }

  return {
    hotTopics: selectedTopics,
    articles: topArticles,
  };
}

function isChineseNewsTitle(title = '') {
  // Strictly Chinese: >= 4 CJK ideographs, NO Japanese kana, NO Korean Hangul
  const cjk = (title.match(/[\u4e00-\u9fff]/g) || []).length;
  const hasKana = /[\u3040-\u30ff]/.test(title);
  const hasHangul = /[\uac00-\ud7af]/.test(title);
  return cjk >= 4 && !hasKana && !hasHangul;
}

function computeTrendingForScope(scope, persist = false) {
  const rows = getRecentForTrending(scope, 48);
  if (scope === 'international') {
    let zhRows = rows.filter((r) => isChineseNewsTitle(r.title));
    // If 48h had few Chinese international articles, look back up to 7 days for Chinese reports first
    if (zhRows.length < 8) {
      const weekRows = getRecentForTrending(scope, 168);
      zhRows = weekRows.filter((r) => isChineseNewsTitle(r.title));
    }
    if (zhRows.length >= 3) {
      const zhResult = computeTrendingFromRows(zhRows, persist);
      if (persist) {
        computeTrendingFromRows(rows.filter((r) => !isChineseNewsTitle(r.title)), true);
      }
      return zhResult;
    }
  }
  return computeTrendingFromRows(rows, persist);
}

function refreshAllTrendScores() {
  const domestic = computeTrendingForScope('domestic', true);
  const international = computeTrendingForScope('international', true);
  const acg = computeTrendingForScope('acg', true);
  return { domestic, international, acg };
}

function getTodayTrending() {
  return {
    domestic: computeTrendingForScope('domestic', false),
    international: computeTrendingForScope('international', false),
    updatedAt: Date.now(),
  };
}

function getAcgTrending() {
  return {
    ...computeTrendingForScope('acg', false),
    updatedAt: Date.now(),
  };
}

module.exports = {
  refreshAllTrendScores,
  getTodayTrending,
  getAcgTrending,
};
