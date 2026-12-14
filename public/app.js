(() => {
  const IS_STATIC = Boolean(
    window.__NEWS_HUB_STATIC__ ||
      window.location.hostname.endsWith('github.io') ||
      window.location.protocol === 'file:'
  );

  const FAV_STORAGE_KEY = 'news_hub_fav_countries';
  const DEFAULT_COUNTRY_KEY = 'news_hub_default_country';
  const SKIP_WELCOME_KEY = 'news_hub_skip_country_welcome';

  // Built-in instant country list so welcome modal opens at 0ms before network data finishes
  const PRESET_COUNTRIES = [
    { code: 'TW', name: '台灣', flag: '🇹🇼', region: '台灣', scope: 'domestic' },
    { code: 'US', name: '美國', flag: '🇺🇸', region: '北美', scope: 'international' },
    { code: 'CA', name: '加拿大', flag: '🇨🇦', region: '北美', scope: 'international' },
    { code: 'JP', name: '日本', flag: '🇯🇵', region: '亞洲', scope: 'international' },
    { code: 'KR', name: '韓國', flag: '🇰🇷', region: '亞洲', scope: 'international' },
    { code: 'HK', name: '香港', flag: '🇭🇰', region: '亞洲', scope: 'international' },
    { code: 'SG', name: '新加坡', flag: '🇸🇬', region: '亞洲', scope: 'international' },
    { code: 'MY', name: '馬來西亞', flag: '🇲🇾', region: '亞洲', scope: 'international' },
    { code: 'IN', name: '印度', flag: '🇮🇳', region: '亞洲', scope: 'international' },
    { code: 'UK', name: '英國', flag: '🇬🇧', region: '歐洲', scope: 'international' },
    { code: 'DE', name: '德國', flag: '🇩🇪', region: '歐洲', scope: 'international' },
    { code: 'FR', name: '法國', flag: '🇫🇷', region: '歐洲', scope: 'international' },
    { code: 'AU', name: '澳洲', flag: '🇦🇺', region: '大洋洲', scope: 'international' },
    { code: 'INTL', name: '全球綜合', flag: '🌍', region: '全球', scope: 'international' },
  ];

  const state = {
    scope: 'all', // 'all' | 'domestic' | 'international' | 'favorites'
    region: 'all',
    country: 'all',
    publisher: 'all',
    category: 'all',
    lifeSubtopic: 'all',
    days: 21,
    sort: 'latest',
    q: '',
    page: 1,
    limit: 24,
    meta: null,
    status: null,
    staticArticles: [],
    staticArticlesById: new Map(),
    renderedItemsById: new Map(),
    dynamicCategoryCounts: null,
    dynamicCategoryTotal: null,
    lastKnownFinishAt: null,
    currentModalArticleId: null,
    appMode: 'general', // 'general' | 'acg'
  };

  const acgState = {
    loaded: false,
    loading: false,
    meta: null,
    articles: [],
    articlesById: new Map(),
    category: 'all',
    region: 'all',
    publisher: 'all',
    q: '',
    sort: 'latest',
    page: 1,
    limit: 24,
    activeAgencyId: null,
  };

  const els = {
    siteHeader: document.querySelector('.site-header'),
    brandHome: document.getElementById('brandHome'),
    searchForm: document.getElementById('searchForm'),
    searchInput: document.getElementById('searchInput'),
    searchSubmitBtn: document.getElementById('searchSubmitBtn'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    syncPill: document.getElementById('syncPill'),
    syncDot: document.getElementById('syncDot'),
    syncStatusLabel: document.getElementById('syncStatusLabel'),
    syncCountdown: document.getElementById('syncCountdown'),
    manualScrapeBtn: document.getElementById('manualScrapeBtn'),
    openCountryPickerBtn: document.getElementById('openCountryPickerBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    trendingSection: document.getElementById('trendingSection'),
    trendingHeader: document.getElementById('trendingHeader'),
    trendingToggleBtn: document.getElementById('trendingToggleBtn'),
    domesticHotTopics: document.getElementById('domesticHotTopics'),
    domesticTrendingList: document.getElementById('domesticTrendingList'),
    intlHotTopics: document.getElementById('intlHotTopics'),
    intlTrendingList: document.getElementById('intlTrendingList'),
    lifeHotTopics: document.getElementById('lifeHotTopics'),
    lifeTrendingList: document.getElementById('lifeTrendingList'),
    quickLifeBtn: document.getElementById('quickLifeBtn'),
    trendingUpdatedText: document.getElementById('trendingUpdatedText'),

    daysSelect: document.getElementById('daysSelect'),
    sortSelect: document.getElementById('sortSelect'),
    regionPills: document.getElementById('regionPills'),
    countryFilterGroup: document.getElementById('countryFilterGroup'),
    countryFilterTitle: document.getElementById('countryFilterTitle'),
    countryPills: document.getElementById('countryPills'),
    publisherFilterGroup: document.getElementById('publisherFilterGroup'),
    publisherFilterTitle: document.getElementById('publisherFilterTitle'),
    publisherFilterHint: document.getElementById('publisherFilterHint'),
    selectedCountryFavBtn: document.getElementById('selectedCountryFavBtn'),
    publisherPills: document.getElementById('publisherPills'),
    categoryPills: document.getElementById('categoryPills'),
    lifeSubtopicGroup: document.getElementById('lifeSubtopicGroup'),
    lifeSubtopicPills: document.getElementById('lifeSubtopicPills'),
    activeFiltersBar: document.getElementById('activeFiltersBar'),
    activeFilterChips: document.getElementById('activeFilterChips'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),

    feedSection: document.getElementById('feedSection'),
    feedStats: document.getElementById('feedStats'),
    feedRunSummary: document.getElementById('feedRunSummary'),
    articlesGrid: document.getElementById('articlesGrid'),
    emptyState: document.getElementById('emptyState'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    paginationBar: document.getElementById('paginationBar'),

    articleModal: document.getElementById('articleModal'),
    modalBadges: document.getElementById('modalBadges'),
    modalRescrapeBtn: document.getElementById('modalRescrapeBtn'),
    modalOriginalLink: document.getElementById('modalOriginalLink'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    modalLoading: document.getElementById('modalLoading'),
    readerArticle: document.getElementById('readerArticle'),
    modalTitle: document.getElementById('modalTitle'),
    modalMeta: document.getElementById('modalMeta'),
    readerHero: document.getElementById('readerHero'),
    readerHeroImg: document.getElementById('readerHeroImg'),
    readerContent: document.getElementById('readerContent'),
    readerGallery: document.getElementById('readerGallery'),
    galleryCount: document.getElementById('galleryCount'),
    galleryGrid: document.getElementById('galleryGrid'),

    imageLightbox: document.getElementById('imageLightbox'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCaption: document.getElementById('lightboxCaption'),
    lightboxClose: document.getElementById('lightboxClose'),
    countryWelcomeModal: document.getElementById('countryWelcomeModal'),
    countryWelcomeCloseBtn: document.getElementById('countryWelcomeCloseBtn'),
    welcomeCountryGrid: document.getElementById('welcomeCountryGrid'),
    rememberCountryCheckbox: document.getElementById('rememberCountryCheckbox'),
    syncModal: document.getElementById('syncModal'),
    syncModalCloseBtn: document.getElementById('syncModalCloseBtn'),
    syncModalRefreshBtn: document.getElementById('syncModalRefreshBtn'),
    syncStatsGrid: document.getElementById('syncStatsGrid'),
    syncNewsHeading: document.getElementById('syncNewsHeading'),
    syncNewsList: document.getElementById('syncNewsList'),
    mobileRefreshBtn: document.getElementById('mobileRefreshBtn'),
    backToTopBtn: document.getElementById('backToTopBtn'),
    toastContainer: document.getElementById('toastContainer'),

    // Mode Switcher & ACG Mode elements
    modeSwitcher: document.getElementById('modeSwitcher'),
    filterDock: document.getElementById('filterDock'),
    acgModeRoot: document.getElementById('acgModeRoot'),
    acgTotalPill: document.getElementById('acgTotalPill'),
    acgTrendingSection: document.getElementById('acgTrendingSection'),
    acgTrendingHeader: document.getElementById('acgTrendingHeader'),
    acgTrendingToggleBtn: document.getElementById('acgTrendingToggleBtn'),
    acgHotTopics: document.getElementById('acgHotTopics'),
    acgTrendingList: document.getElementById('acgTrendingList'),
    acgSocialSection: document.getElementById('acgSocialSection'),
    acgSocialHeader: document.getElementById('acgSocialHeader'),
    acgSocialToggleBtn: document.getElementById('acgSocialToggleBtn'),
    acgOfficialSocialWall: document.getElementById('acgOfficialSocialWall'),
    acgSortSelect: document.getElementById('acgSortSelect'),
    acgCategoryPills: document.getElementById('acgCategoryPills'),
    acgRegionPills: document.getElementById('acgRegionPills'),
    acgPublisherPills: document.getElementById('acgPublisherPills'),
    acgActiveFiltersBar: document.getElementById('acgActiveFiltersBar'),
    acgActiveFilterChips: document.getElementById('acgActiveFilterChips'),
    acgResetFiltersBtn: document.getElementById('acgResetFiltersBtn'),
    acgFeedSection: document.getElementById('acgFeedSection'),
    acgFeedStats: document.getElementById('acgFeedStats'),
    acgArticlesGrid: document.getElementById('acgArticlesGrid'),
    acgEmptyState: document.getElementById('acgEmptyState'),
    acgEmptyResetBtn: document.getElementById('acgEmptyResetBtn'),
    acgPaginationBar: document.getElementById('acgPaginationBar'),
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function imgSrc(url) {
    if (!url) return '';
    if (IS_STATIC) return url;
    return `/api/image-proxy?url=${encodeURIComponent(url)}`;
  }

  function formatRelativeTime(ms) {
    if (!ms) return '';
    const diff = Date.now() - ms;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return '剛剛';
    if (mins < 60) return `${mins} 分鐘前`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} 小時前`;
    const days = Math.floor(hours / 24);
    if (days <= 21) return `${days} 天前`;
    return new Date(ms).toLocaleDateString('zh-TW');
  }

  function formatFullDate(ms) {
    if (!ms) return '';
    return new Date(ms).toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function showToast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    els.toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function getCountryInfo(code) {
    const list = state.meta?.countries || PRESET_COUNTRIES;
    return list.find((c) => c.code === code) || { code, name: code, flag: '🌐', region: '全球' };
  }

  function getLocalFavorites() {
    try {
      const parsed = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setLocalFavorites(list) {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  // ==================== THEME ====================
  function initTheme() {
    const saved = localStorage.getItem('news_hub_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    els.themeToggleBtn.textContent = saved === 'dark' ? '☀️' : '🌙';
  }

  els.themeToggleBtn.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme') || 'light';
    const next = curr === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('news_hub_theme', next);
    els.themeToggleBtn.textContent = next === 'dark' ? '☀️' : '🌙';
  });

  // ==================== STATIC CLIENT-SIDE COMPUTATION ====================
  function isWithinDaysWindow(article, days) {
    const safeDays = Math.max(Number(days) || 21, 1);
    const maxForScope = article.scope === 'domestic' ? Math.min(safeDays, 21) : Math.min(safeDays, 14);
    const cutoff = Date.now() - maxForScope * 24 * 60 * 60 * 1000;
    return article.published_at >= cutoff;
  }

  function computeStaticFacets(articles, days) {
    const active = articles.filter((a) => isWithinDaysWindow(a, days));

    const scopeMap = new Map();
    const countryMap = new Map();
    const catMap = new Map();
    const pubMap = new Map();
    const pubByCountryMap = new Map();
    const regMap = new Map();

    for (const a of active) {
      scopeMap.set(a.scope, (scopeMap.get(a.scope) || 0) + 1);
      countryMap.set(a.country_code, (countryMap.get(a.country_code) || 0) + 1);
      catMap.set(a.category, (catMap.get(a.category) || 0) + 1);
      regMap.set(a.region, (regMap.get(a.region) || 0) + 1);
      if (a.scope === 'domestic') {
        pubMap.set(a.publisher_id, (pubMap.get(a.publisher_id) || 0) + 1);
      }
      const key = `${a.country_code}::${a.publisher_id}`;
      const existing = pubByCountryMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        pubByCountryMap.set(key, {
          country_code: a.country_code,
          publisher_id: a.publisher_id,
          publisher_name: a.publisher_name,
          count: 1,
        });
      }
    }

    return {
      byScope: [...scopeMap.entries()].map(([scope, count]) => ({ scope, count })),
      byCountry: [...countryMap.entries()].map(([country_code, count]) => ({ country_code, count })),
      byCategory: [...catMap.entries()].map(([category, count]) => ({ category, count })),
      byDomesticPublisher: [...pubMap.entries()].map(([publisher_id, count]) => ({ publisher_id, count })),
      byPublisherByCountry: [...pubByCountryMap.values()].sort((a, b) => b.count - a.count),
      byRegion: [...regMap.entries()].map(([region, count]) => ({ region, count })),
    };
  }

  function queryStaticArticles() {
    const favSet = new Set(state.meta?.favoriteCountries || []);
    const qLower = state.q.trim().toLowerCase();

    // First filter by scope, region, country, publisher, days, q (excluding category) so category pills reflect this exact selection!
    const baseFiltered = state.staticArticles.filter((a) => {
      if (!isWithinDaysWindow(a, state.days)) return false;
      if (state.scope === 'favorites') {
        if (!favSet.has(a.country_code)) return false;
      } else if (state.scope !== 'all' && a.scope !== state.scope) {
        return false;
      }
      if (state.country !== 'all' && a.country_code !== state.country) return false;
      if (state.region !== 'all' && a.region !== state.region) return false;
      if (state.publisher !== 'all' && a.publisher_id !== state.publisher) return false;
      if (qLower) {
        const hay = `${a.title} ${a.summary || ''} ${a.publisher_name || ''} ${a.country_name || ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    const catCounts = {};
    for (const a of baseFiltered) {
      catCounts[a.category] = (catCounts[a.category] || 0) + 1;
    }

    let filtered = baseFiltered.filter((a) => {
      if (state.category !== 'all' && a.category !== state.category) return false;
      if (state.lifeSubtopic !== 'all') {
        const sub = (state.meta?.lifeSubtopics || []).find((s) => s.id === state.lifeSubtopic);
        if (sub && sub.keywords && sub.keywords.length) {
          const hayLife = `${a.title} ${a.summary || ''}`.toLowerCase();
          if (!sub.keywords.some((kw) => hayLife.includes(kw.toLowerCase()))) return false;
        }
      }
      return true;
    });

    if (state.sort === 'trending') {
      filtered.sort((a, b) => (b.trend_score || 0) - (a.trend_score || 0) || b.published_at - a.published_at);
    } else {
      filtered.sort((a, b) => b.published_at - a.published_at);
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / state.limit);
    const offset = (state.page - 1) * state.limit;
    const items = filtered.slice(offset, offset + state.limit);

    return {
      items,
      total,
      page: state.page,
      limit: state.limit,
      totalPages,
      categoryCounts: catCounts,
      categoryTotal: baseFiltered.length,
    };
  }

  const articleCache = new Map();
  const inFlightArticles = new Map();
  const loadedChunks = new Set();
  const inFlightChunks = new Map();
  let staticFullLoaded = false;
  let fullArticlesPromise = null;

  const SWR_CACHE_NAME = 'pulsenews-swr-v1';

  async function readSwrJson(key) {
    if (!('caches' in window)) return null;
    try {
      const cache = await caches.open(SWR_CACHE_NAME);
      const res = await cache.match(key);
      return res ? await res.json() : null;
    } catch {
      return null;
    }
  }

  async function writeSwrJson(key, data) {
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open(SWR_CACHE_NAME);
      await cache.put(
        key,
        new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
      );
    } catch {}
  }

  function chunkKeyOf(c) {
    if (typeof c === 'string' && c) return c;
    if (typeof c === 'number') return `c${c}`;
    return '';
  }

  function lookupArticleMeta(articleId) {
    return (
      state.staticArticlesById.get(articleId) ||
      acgState.articlesById.get(articleId) ||
      state.renderedItemsById.get(articleId) ||
      null
    );
  }

  function hydrateChunkIntoCache(bundle) {
    if (!bundle || typeof bundle !== 'object') return;
    for (const [id, payload] of Object.entries(bundle)) {
      if (!payload) continue;
      const meta = lookupArticleMeta(id) || { id };
      articleCache.set(id, {
        ...meta,
        content_html: payload.h || '',
        content_text: payload.t || '',
        word_count: Number(payload.w) || (payload.t ? payload.t.length : 0),
        images: Array.isArray(payload.i) ? payload.i : [],
      });
    }
  }

  // Fast fetch with auto-retry on GitHub Pages Fastly cold-miss stalls (>2.8s)
  async function fastFetchJson(url, timeoutMs = 2800, retries = 2) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        clearTimeout(timer);
        if (attempt === retries) throw err;
      }
    }
    return null;
  }

  async function loadChunk(chunkKey, bustCache = false) {
    if (!IS_STATIC) return;
    if (!bustCache && loadedChunks.has(chunkKey)) return;
    if (!bustCache && inFlightChunks.has(chunkKey)) return inFlightChunks.get(chunkKey);

    const qs = bustCache ? `?t=${Date.now()}` : '';
    const p = fastFetchJson(`./data/chunks/${chunkKey}.json${qs}`, 2800, 2)
      .then((bundle) => {
        if (bundle) {
          hydrateChunkIntoCache(bundle);
          loadedChunks.add(chunkKey);
        }
      })
      .catch(() => {})
      .finally(() => {
        inFlightChunks.delete(chunkKey);
      });

    inFlightChunks.set(chunkKey, p);
    return p;
  }

  function fetchFullArticle(articleId, forceRefresh = false) {
    if (!forceRefresh && articleCache.has(articleId)) {
      return Promise.resolve(articleCache.get(articleId));
    }
    if (!forceRefresh && inFlightArticles.has(articleId)) {
      return inFlightArticles.get(articleId);
    }

    if (IS_STATIC) {
      const promise = (async () => {
        let meta = lookupArticleMeta(articleId);
        if (!meta && fullArticlesPromise) {
          await fullArticlesPromise;
          meta = lookupArticleMeta(articleId);
        }
        const ck = meta ? chunkKeyOf(meta.c) : '';
        if (ck) {
          await loadChunk(ck, forceRefresh);
          if (articleCache.has(articleId)) return articleCache.get(articleId);
        }
        // Fallback: ensure hot chunk loaded
        await loadChunk('hot', forceRefresh);
        if (articleCache.has(articleId)) return articleCache.get(articleId);
        throw new Error('無法載入文章');
      })().finally(() => {
        inFlightArticles.delete(articleId);
      });
      inFlightArticles.set(articleId, promise);
      return promise;
    }

    const url = `/api/articles/${encodeURIComponent(articleId)}${forceRefresh ? '?refresh=1' : ''}`;
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('無法載入文章');
        return res.json();
      })
      .then((art) => {
        articleCache.set(articleId, art);
        return art;
      })
      .finally(() => {
        inFlightArticles.delete(articleId);
      });

    inFlightArticles.set(articleId, promise);
    return promise;
  }

  function prefetchArticle(articleId) {
    if (!articleId || articleCache.has(articleId)) return;
    if (IS_STATIC) {
      const meta = lookupArticleMeta(articleId);
      const ck = meta ? chunkKeyOf(meta.c) : '';
      if (ck) loadChunk(ck, false);
      return;
    }
    if (!inFlightArticles.has(articleId)) {
      fetchFullArticle(articleId, false).catch(() => {});
    }
  }

  let prefetchTimer = null;
  function schedulePrefetchVisible(items) {
    if (!Array.isArray(items) || !items.length) return;
    if (prefetchTimer) clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(async () => {
      if (IS_STATIC) {
        // Prefetch at most 2 unique chunks covering the visible page!
        const chunkIds = [];
        for (const it of items) {
          if (!it || articleCache.has(it.id)) continue;
          const key = chunkKeyOf(it.c);
          if (key && !loadedChunks.has(key) && !chunkIds.includes(key)) {
            chunkIds.push(key);
            if (chunkIds.length >= 2) break;
          }
        }
        await Promise.all(chunkIds.map((k) => loadChunk(k, false)));
        return;
      }
      const missing = items.map((i) => i.id).filter((id) => id && !articleCache.has(id)).slice(0, 8);
      for (const id of missing) {
        if (!articleCache.has(id)) {
          try { await fetchFullArticle(id, false); } catch {}
        }
      }
    }, 200);
  }

  function applyStaticMetaAndArticles(meta, articles, isFullList) {
    if (!meta || !Array.isArray(articles)) return;
    state.staticArticles = articles;
    state.staticArticlesById = new Map(articles.map((a) => [a.id, a]));
    meta.favoriteCountries = getLocalFavorites();
    // During Stage 1 (initial ~220 subset), keep server-computed full facets from meta.json!
    if (isFullList) {
      staticFullLoaded = true;
      meta.facets = computeStaticFacets(state.staticArticles, state.days);
    }
    state.meta = meta;
    state.status = meta.status;
    if (state.status?.lastRunFinishedAt) {
      state.lastKnownFinishAt = state.status.lastRunFinishedAt;
    }
    renderFilters();
    renderStatus();
  }

  // ==================== API / DATA FETCHERS ====================
  async function fetchMeta(bustCache = false) {
    if (IS_STATIC) {
      const bootVer = window.__NEWS_HUB_BOOT__?.meta?.generatedAt || '';
      const qs = bustCache ? `?t=${Date.now()}` : bootVer ? `?v=${bootVer}` : '';
      if (bustCache) {
        articleCache.clear();
        loadedChunks.clear();
        staticFullLoaded = false;
      }

      // STAGE 1 (~35KB gzipped): fetch meta + lightweight initial ~220 newest/per-country articles for <0.5s first paint!
      const [meta, initArticles] = await Promise.all([
        fastFetchJson(`./data/meta.json${qs}`, 3200, 2),
        fastFetchJson(`./data/articles-initial.json${qs}`, 3200, 2),
      ]);
      if (!meta || !Array.isArray(initArticles)) return;

      applyStaticMetaAndArticles(meta, initArticles, false);
      writeSwrJson('./data/meta.json', meta);
      writeSwrJson('./data/articles-initial.json', initArticles);

      // STAGE 2 (Silent Background): preload hot full-articles chunk (0ms click!) + full 6,500 article index
      loadChunk('hot', bustCache);
      fullArticlesPromise = fastFetchJson(`./data/articles.json${qs}`, 15000, 1)
        .then((fullArticles) => {
          if (!Array.isArray(fullArticles) || !fullArticles.length) return;
          applyStaticMetaAndArticles(state.meta || meta, fullArticles, true);
          // Re-fill any hot-chunk entries with complete metadata if they loaded earlier
          for (const [id, cached] of articleCache.entries()) {
            const m = state.staticArticlesById.get(id);
            if (m) articleCache.set(id, { ...m, ...cached, title: m.title, url: m.url });
          }
          fetchArticles();
          if (els.countryWelcomeModal && !els.countryWelcomeModal.classList.contains('hidden')) {
            renderWelcomeCountryGrid();
          }
        })
        .catch(() => {});

      return;
    }

    const res = await fetch(`/api/meta?days=${state.days}`);
    if (!res.ok) return;
    state.meta = await res.json();
    state.status = state.meta.status;
    if (state.status?.lastRunFinishedAt) {
      state.lastKnownFinishAt = state.status.lastRunFinishedAt;
    }
    renderFilters();
    renderStatus();
  }

  async function fetchTrending(bustCache = false) {
    const url = IS_STATIC
      ? `./data/trending.json${bustCache ? `?t=${Date.now()}` : ''}`
      : '/api/trending';
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    if (IS_STATIC) writeSwrJson('./data/trending.json', data);
    renderTrendingPanel('domestic', data.domestic, els.domesticHotTopics, els.domesticTrendingList);
    renderTrendingPanel('international', data.international, els.intlHotTopics, els.intlTrendingList);
    if (data.updatedAt) {
      els.trendingUpdatedText.textContent = `跨媒體重要話題分析 · 更新於 ${new Date(data.updatedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}`;
    }
  }

  async function fetchArticles() {
    if (IS_STATIC) {
      const data = queryStaticArticles();
      state.dynamicCategoryCounts = data.categoryCounts;
      state.dynamicCategoryTotal = data.categoryTotal;
      renderCategoryPills();
      renderArticles(data);
      renderActiveFilterChips();
      return;
    }

    const params = new URLSearchParams();
    if (state.scope === 'favorites' && state.country === 'all') {
      params.set('favoritesOnly', '1');
    } else if (state.scope !== 'all' && state.scope !== 'favorites') {
      params.set('scope', state.scope);
    }
    if (state.country !== 'all') params.set('country', state.country);
    if (state.region !== 'all') params.set('region', state.region);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.lifeSubtopic !== 'all') params.set('lifeSubtopic', state.lifeSubtopic);
    if (state.publisher !== 'all') params.set('publisher', state.publisher);
    if (state.q.trim()) params.set('q', state.q.trim());
    params.set('days', String(state.days));
    params.set('sort', state.sort);
    params.set('page', String(state.page));
    params.set('limit', String(state.limit));

    const res = await fetch(`/api/articles?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.categoryCounts) {
      state.dynamicCategoryCounts = data.categoryCounts;
      state.dynamicCategoryTotal = data.categoryTotal;
      renderCategoryPills();
    }
    renderArticles(data);
    renderActiveFilterChips();
  }

  async function pollStatus() {
    try {
      if (IS_STATIC) {
        const res = await fetch(`./data/meta.json?t=${Date.now()}`);
        if (!res.ok) return;
        const freshMeta = await res.json();
        const st = freshMeta.status;

        // Also check GitHub public Actions status when running on github.io
        if (st && window.location.hostname.endsWith('github.io')) {
          try {
            const owner = window.location.hostname.split('.')[0];
            const repo = window.location.pathname.split('/').filter(Boolean)[0];
            if (owner && repo) {
              const ghRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/runs?per_page=1`);
              if (ghRes.ok) {
                const ghData = await ghRes.json();
                const latestRun = ghData.workflow_runs?.[0];
                if (latestRun) {
                  st.ghRunning = latestRun.status === 'in_progress' || latestRun.status === 'queued';
                  st.ghActionsUrl = `https://github.com/${owner}/${repo}/actions/workflows/deploy-pages.yml`;
                }
              }
            }
          } catch {
            // ignore GitHub API rate-limit errors
          }
        }

        if (st) {
          state.status = st;
          renderStatus();
        }
        if (st?.lastRunFinishedAt && st.lastRunFinishedAt !== state.lastKnownFinishAt) {
          state.lastKnownFinishAt = st.lastRunFinishedAt;
          showToast('偵測到最新新聞排程更新，已自動同步畫面！');
          await Promise.all([fetchMeta(true), fetchTrending(true)]);
          fetchArticles();
        }
        if (els.syncModal && !els.syncModal.classList.contains('hidden')) {
          renderSyncModalContent();
        }
        return;
      }

      const res = await fetch('/api/status');
      if (!res.ok) return;
      const st = await res.json();
      const prevRunning = state.status?.isRunning;
      state.status = st;
      renderStatus();
      if (els.syncModal && !els.syncModal.classList.contains('hidden')) {
        renderSyncModalContent();
      }

      if (
        st.lastRunFinishedAt &&
        st.lastRunFinishedAt !== state.lastKnownFinishAt &&
        !st.isRunning
      ) {
        state.lastKnownFinishAt = st.lastRunFinishedAt;
        if (prevRunning || st.lastNewCount > 0 || st.lastUpdatedCount > 0) {
          showToast(`已完成最新新聞抓取：新增 ${st.lastNewCount} 篇、更新全文 ${st.lastUpdatedCount} 篇`);
        }
        await Promise.all([fetchMeta(), fetchTrending(), fetchArticles()]);
      }
    } catch {
      // ignore transient poll errors
    }
  }

  // ==================== RENDER STATUS & COUNTDOWN ====================
  function renderStatus() {
    const st = state.status;
    if (!st) return;

    if (IS_STATIC) {
      els.syncDot.classList.remove('running');
      els.syncStatusLabel.textContent = 'GitHub 每 5 分鐘自動抓取';
      els.manualScrapeBtn.disabled = false;
      els.manualScrapeBtn.innerHTML = '<span class="btn-icon">↻</span> 同步最新';
      els.modalRescrapeBtn.classList.add('hidden');
    } else if (st.isRunning) {
      els.syncDot.classList.add('running');
      els.syncStatusLabel.textContent = '正在抓取最新新聞...';
      els.manualScrapeBtn.disabled = true;
      els.manualScrapeBtn.innerHTML = '<span class="btn-icon">⟳</span> 抓取中...';
    } else {
      els.syncDot.classList.remove('running');
      els.syncStatusLabel.textContent = `每 ${st.intervalMinutes} 分鐘自動更新`;
      els.manualScrapeBtn.disabled = false;
      els.manualScrapeBtn.innerHTML = '<span class="btn-icon">↻</span> 立即抓取';
    }

    const lastTime = st.lastRunFinishedAt
      ? new Date(st.lastRunFinishedAt).toLocaleString('zh-TW', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '首次抓取中';

    els.feedRunSummary.textContent =
      `台灣21天・國外14天共 ${st.totalActiveArticles || 0} 篇 · 來源 ${st.workingFeeds || 0}/${st.totalFeeds || 0} · 更新於 ${lastTime}`;

    updateCountdownText();
    syncMobileStickyOffset();
  }

  function updateCountdownText() {
    const st = state.status;
    if (!st) return;
    if (!IS_STATIC && st.isRunning) {
      els.syncCountdown.textContent = '同步國內外新聞與全文圖片...';
      return;
    }
    if (IS_STATIC && st.ghRunning) {
      els.syncDot.classList.add('running');
      els.syncCountdown.textContent = 'GitHub 雲端正在抓取中...';
      return;
    }
    if (IS_STATIC) {
      els.syncDot.classList.remove('running');
    }
    if (!st.nextRunAt) {
      els.syncCountdown.textContent = '每 5 分鐘自動排程';
      return;
    }
    const remainingSec = Math.max(0, Math.floor((st.nextRunAt - Date.now()) / 1000));
    if (IS_STATIC && remainingSec === 0) {
      const ago = st.lastRunFinishedAt ? formatRelativeTime(st.lastRunFinishedAt) : '稍早';
      els.syncCountdown.textContent = `上次更新 ${ago} · 等待 GitHub 排程`;
      return;
    }
    const m = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const s = String(remainingSec % 60).padStart(2, '0');
    els.syncCountdown.textContent = `預計下次更新 ${m}:${s}`;
  }

  // ==================== RENDER TRENDING ====================
  function renderTrendingPanel(scope, panelData, topicsEl, listEl) {
    const hotTopics = panelData?.hotTopics || [];
    const articles = panelData?.articles || [];

    if (!hotTopics.length) {
      topicsEl.innerHTML = '<span class="topic-placeholder">正在彙整熱門話題標籤...</span>';
    } else {
      topicsEl.innerHTML = hotTopics
        .slice(0, 7)
        .map(
          (t) => `
          <button class="topic-chip" data-topic="${esc(t.keyword)}" data-scope="${scope}" title="點擊篩選「${esc(t.keyword)}」相關新聞">
            <span>#${esc(t.keyword)}</span>
            <span class="topic-cnt">${t.articleCount}篇</span>
          </button>`
        )
        .join('');
    }

    if (!articles.length) {
      listEl.innerHTML =
        '<div class="topic-placeholder" style="padding:18px 8px;">正在抓取最新新聞，稍後將顯示今日重要趨勢...</div>';
      return;
    }

    const [lead, ...rest] = articles;
    const leadCountry = getCountryInfo(lead.country_code);
    const leadHasImg = Boolean(lead.cover_image);

    const leadHtml = `
      <div class="trend-lead ${leadHasImg ? '' : 'no-img'}" data-article-id="${esc(lead.id)}">
        ${
          leadHasImg
            ? `<img class="trend-lead-img" src="${imgSrc(lead.cover_image)}" referrerpolicy="no-referrer" alt="${esc(lead.title)}" loading="lazy" onerror="this.closest('.trend-lead').classList.add('no-img'); this.remove();" />`
            : ''
        }
        <div class="trend-lead-body">
          <div>
            <div class="trend-meta" style="margin-top:0; margin-bottom:4px;">
              <span class="heat-tag">TOP 1 重要話題</span>
              <span>${leadCountry.flag} ${esc(lead.publisher_name)}</span>
              <span>· ${esc(lead.category_label)}</span>
            </div>
            <div class="trend-lead-title">${esc(lead.title)}</div>
          </div>
          <div class="trend-lead-summary">${esc(lead.summary || '')}</div>
          <div class="trend-meta">
            <span>🕒 ${formatRelativeTime(lead.published_at)}</span>
            ${lead.cross_publisher_count >= 2 ? `<span>🔥 ${lead.cross_publisher_count} 家媒體關注</span>` : ''}
          </div>
        </div>
      </div>
    `;

    const rowsHtml = rest
      .slice(0, 5)
      .map((item, idx) => {
        const c = getCountryInfo(item.country_code);
        return `
          <div class="trend-row" data-article-id="${esc(item.id)}">
            <span class="trend-rank ${idx < 2 ? 'top' : ''}">${idx + 2}</span>
            <div class="trend-row-content">
              <div class="trend-row-title">${esc(item.title)}</div>
              <div class="trend-meta">
                <span>${c.flag} ${esc(item.publisher_name)}</span>
                <span>· ${esc(item.category_label)}</span>
                <span>· ${formatRelativeTime(item.published_at)}</span>
                ${item.trend_topic ? `<span class="heat-tag">#${esc(item.trend_topic)}</span>` : ''}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.innerHTML = `${leadHtml}<div class="trend-row-list">${rowsHtml}</div>`;
  }

  function renderLifeTrendingPanel(panelData) {
    if (!els.lifeHotTopics || !els.lifeTrendingList) return;
    const hotTopics = panelData?.hotTopics || [];
    const articles = panelData?.articles || [];

    if (!hotTopics.length) {
      els.lifeHotTopics.innerHTML = '<span class="topic-placeholder">正在彙整生活熱門話題...</span>';
    } else {
      els.lifeHotTopics.innerHTML = hotTopics
        .slice(0, 8)
        .map(
          (t) => `
          <button class="topic-chip" data-life-topic="${esc(t.keyword)}" title="點擊篩選「${esc(t.keyword)}」相關生活新聞">
            <span>#${esc(t.keyword)}</span>
            <span class="topic-cnt">${t.articleCount}篇</span>
          </button>`
        )
        .join('');
    }

    if (!articles.length) {
      els.lifeTrendingList.innerHTML = '<div class="topic-placeholder">正在抓取最新生活新聞...</div>';
      return;
    }

    els.lifeTrendingList.innerHTML = articles
      .slice(0, 4)
      .map((item) => {
        const c = getCountryInfo(item.country_code);
        const hasImg = Boolean(item.cover_image);
        return `
          <div class="life-mini-card" data-article-id="${esc(item.id)}">
            ${
              hasImg
                ? `<img class="life-mini-img" src="${imgSrc(item.cover_image)}" referrerpolicy="no-referrer" alt="${esc(item.title)}" loading="lazy" onerror="this.remove();" />`
                : ''
            }
            <div class="life-mini-body">
              <div class="trend-meta" style="margin-top:0;">
                <span>${c.flag} ${esc(item.publisher_name)}</span>
                <span>· ${formatRelativeTime(item.published_at)}</span>
              </div>
              <div class="life-mini-title">${esc(item.title)}</div>
            </div>
          </div>`;
      })
      .join('');
  }

  // ==================== RENDER FILTERS ====================
  function renderFilters() {
    if (!state.meta) return;
    const { countries, favoriteCountries, facets } = state.meta;

    const scopeMap = Object.fromEntries((facets.byScope || []).map((r) => [r.scope, Number(r.count)]));
    const domCount = scopeMap.domestic || 0;
    const intlCount = scopeMap.international || 0;
    const totalCount = domCount + intlCount;

    const regionCounts = Object.fromEntries((facets.byRegion || []).map((r) => [r.region, Number(r.count)]));
    const countryCounts = Object.fromEntries(
      (facets.byCountry || []).map((r) => [r.country_code, Number(r.count)])
    );
    const favList = favoriteCountries || [];
    const favSet = new Set(favList);

    // Row 2: 地區選擇 — 全部地區、台灣、美國、全球、最愛國家 | 各洲（亞洲、北美、歐洲、大洋洲）
    const isAllSelected =
      state.scope === 'all' && state.region === 'all' && state.country === 'all';
    const isTwDirect = state.country === 'TW' && state.region === 'all';
    const isUsDirect = state.country === 'US' && state.region === 'all';
    const isIntlDirect = state.country === 'INTL' && state.region === 'all';
    const isFavActive = state.scope === 'favorites';

    const CONTINENTS = [
      { id: '亞洲', icon: '🌏', label: '亞洲' },
      { id: '北美', icon: '🌎', label: '北美' },
      { id: '歐洲', icon: '🌍', label: '歐洲' },
      { id: '大洋洲', icon: '🦘', label: '大洋洲' },
    ];

    const shortcutHtml = `
      <button class="pill ${isAllSelected ? 'active' : ''}" data-area-shortcut="all">
        <span>🌐 全部地區</span>
        <span class="pill-count">${totalCount}</span>
      </button>
      <button class="pill ${isTwDirect ? 'active' : ''}" data-area-shortcut="TW">
        <span>🇹🇼 台灣</span>
        <span class="pill-count">${countryCounts.TW || 0}</span>
      </button>
      <button class="pill ${isUsDirect ? 'active' : ''}" data-area-shortcut="US">
        <span>🇺🇸 美國</span>
        <span class="pill-count">${countryCounts.US || 0}</span>
      </button>
      <button class="pill ${isIntlDirect ? 'active' : ''}" data-area-shortcut="INTL">
        <span>🌍 全球</span>
        <span class="pill-count">${countryCounts.INTL || 0}</span>
      </button>
      <button class="pill fav-pill ${isFavActive ? 'active' : ''}" data-area-shortcut="favorites">
        <span>⭐ 最愛國家</span>
        <span class="pill-count">${favList.length}</span>
      </button>
      <span class="region-divider" aria-hidden="true"></span>
    `;

    const continentsHtml = CONTINENTS.map((cont) => {
      const cnt = regionCounts[cont.id] || 0;
      const isActive = state.region === cont.id;
      return `
        <button class="pill ${isActive ? 'active' : ''}" data-region="${esc(cont.id)}">
          <span>${cont.icon} ${esc(cont.label)}</span>
          <span class="pill-count">${cnt}</span>
        </button>`;
    }).join('');

    els.regionPills.innerHTML = shortcutHtml + continentsHtml;

    // Row 3: 國家選擇 — 僅在點選特定洲（亞洲/北美/歐洲/大洋洲）或「最愛國家」時展開
    const showCountryBar = state.region !== 'all' || isFavActive;
    els.countryFilterGroup.classList.toggle('hidden', !showCountryBar);

    if (showCountryBar) {
      let visibleCountries = [];
      if (isFavActive) {
        visibleCountries = countries.filter((c) => favSet.has(c.code));
        els.countryFilterTitle.textContent = '⭐ 我的最愛國家';
      } else {
        visibleCountries = countries.filter((c) => c.region === state.region);
        els.countryFilterTitle.textContent = `🏳️ ${state.region}國家選擇`;
      }

      visibleCountries.sort((a, b) => {
        const fa = favSet.has(a.code) ? 1 : 0;
        const fb = favSet.has(b.code) ? 1 : 0;
        if (fa !== fb) return fb - fa;
        return (countryCounts[b.code] || 0) - (countryCounts[a.code] || 0);
      });

      if (isFavActive && visibleCountries.length === 0) {
        els.countryPills.innerHTML =
          '<span class="hint-text">尚未加入最愛國家。請先點選任一洲（如亞洲、北美、歐洲）或台灣／美國後點擊 ☆ 加入！</span>';
      } else {
        const allInRegionLabel = isFavActive ? '全部最愛國家' : `全部${state.region}`;
        const allCountryBtn = `
          <button class="pill ${state.country === 'all' ? 'active' : ''}" data-country="all">
            <span>${esc(allInRegionLabel)}</span>
          </button>`;

        const countryChips = visibleCountries
          .map((c) => {
            const isFav = favSet.has(c.code);
            const isActive = state.country === c.code;
            const cnt = countryCounts[c.code] || 0;
            return `
              <div class="country-chip ${isFav ? 'is-favorite' : ''} ${isActive ? 'active' : ''}">
                <button class="country-chip-main" data-country="${esc(c.code)}" title="篩選 ${esc(c.name)} 新聞">
                  <span>${c.flag}</span>
                  <span>${esc(c.name)}</span>
                  <span class="pill-count">${cnt}</span>
                </button>
                <button
                  class="country-star-btn ${isFav ? 'starred' : ''}"
                  data-fav-toggle="${esc(c.code)}"
                  title="${isFav ? '從最愛國家移除' : '加入最愛國家'}"
                  aria-label="${isFav ? '從最愛國家移除' : '加入最愛國家'}"
                >${isFav ? '★' : '☆'}</button>
              </div>`;
          })
          .join('');

        els.countryPills.innerHTML = allCountryBtn + countryChips;
      }
    } else {
      els.countryPills.innerHTML = '';
    }

    // Row 4: 新聞媒體選擇 — 僅在選取特定國家（或最愛國家）時展開
    const publishersByCountry = state.meta.publishersByCountry || {};
    const facetPubRows = facets.byPublisherByCountry || [];
    const facetPubCountMap = new Map();
    for (const row of facetPubRows) {
      facetPubCountMap.set(`${row.country_code}::${row.publisher_id}`, Number(row.count) || 0);
    }

    const FALLBACK_COLORS = ['#1d4ed8', '#047857', '#b91c1c', '#7e22ce', '#c2410c', '#0369a1', '#0f766e', '#4338ca'];

    function buildCountryPublishers(cc) {
      const configured = publishersByCountry[cc] || [];
      const seen = new Set();
      const list = [];
      for (const p of configured) {
        seen.add(p.id);
        list.push({
          id: p.id,
          name: p.name,
          countryCode: cc,
          color: p.color || '#1d4ed8',
          count: facetPubCountMap.get(`${cc}::${p.id}`) || 0,
        });
      }
      for (const row of facetPubRows) {
        if (row.country_code === cc && !seen.has(row.publisher_id)) {
          seen.add(row.publisher_id);
          list.push({
            id: row.publisher_id,
            name: row.publisher_name,
            countryCode: cc,
            color: FALLBACK_COLORS[list.length % FALLBACK_COLORS.length],
            count: Number(row.count) || 0,
          });
        }
      }
      return list.sort((a, b) => b.count - a.count);
    }

    let pubList = [];
    let allPubLabel = '全部媒體';
    let allPubCount = 0;
    let showFlagPrefix = false;
    let showPublisherBar = false;

    if (state.country !== 'all') {
      const cInfo = getCountryInfo(state.country);
      pubList = buildCountryPublishers(state.country);
      allPubCount = countryCounts[state.country] || 0;
      allPubLabel = `全部${cInfo.name}媒體`;
      els.publisherFilterTitle.textContent = `🏢 ${cInfo.flag} ${cInfo.name}新聞媒體`;
      els.publisherFilterHint.textContent = `共 ${pubList.filter((p) => p.count > 0).length} 家媒體`;
      showPublisherBar = pubList.length > 0;

      // Show inline favorite button for the selected country (super convenient for 台灣/美國 shortcuts!)
      if (els.selectedCountryFavBtn) {
        const isFav = favSet.has(state.country);
        els.selectedCountryFavBtn.dataset.favToggle = state.country;
        els.selectedCountryFavBtn.textContent = isFav ? '★ 已加入最愛國家' : '☆ 加入最愛國家';
        els.selectedCountryFavBtn.classList.toggle('starred', isFav);
        els.selectedCountryFavBtn.classList.remove('hidden');
      }
    } else if (isFavActive && favList.length > 0) {
      showFlagPrefix = favList.length > 1;
      for (const cc of favList) {
        pubList.push(...buildCountryPublishers(cc).filter((p) => p.count > 0));
        allPubCount += countryCounts[cc] || 0;
      }
      pubList.sort((a, b) => b.count - a.count);
      allPubLabel = '全部最愛國家媒體';
      els.publisherFilterTitle.textContent = '🏢 ⭐ 最愛國家新聞媒體';
      els.publisherFilterHint.textContent = '點選單一媒體進一步篩選';
      showPublisherBar = pubList.length > 0;
      if (els.selectedCountryFavBtn) els.selectedCountryFavBtn.classList.add('hidden');
    } else {
      showPublisherBar = false;
      if (els.selectedCountryFavBtn) els.selectedCountryFavBtn.classList.add('hidden');
    }

    els.publisherFilterGroup.classList.toggle('hidden', !showPublisherBar);

    if (showPublisherBar) {
      els.publisherPills.innerHTML =
        `<button class="pill ${state.publisher === 'all' ? 'active' : ''}" data-publisher="all">${esc(allPubLabel)} <span class="pill-count">${allPubCount}</span></button>` +
        pubList
          .map((p) => {
            const flag = showFlagPrefix ? `${getCountryInfo(p.countryCode).flag} ` : '';
            return `
              <button class="pill ${state.publisher === p.id ? 'active' : ''}" data-publisher="${esc(p.id)}" data-pub-country="${esc(p.countryCode)}">
                <span class="pub-dot" style="background:${p.color}"></span>
                <span>${flag}${esc(p.name)}</span>
                <span class="pill-count">${p.count}</span>
              </button>`;
          })
          .join('');
    } else {
      els.publisherPills.innerHTML = '';
    }

    renderCategoryPills();
  }

  function renderCategoryPills() {
    if (!state.meta) return;
    const { categories, facets } = state.meta;
    const scopeMap = Object.fromEntries((facets.byScope || []).map((r) => [r.scope, Number(r.count)]));
    const globalTotal = (scopeMap.domestic || 0) + (scopeMap.international || 0);
    const fallbackCatCounts = Object.fromEntries(
      (facets.byCategory || []).map((r) => [r.category, Number(r.count)])
    );

    const catCounts = state.dynamicCategoryCounts || fallbackCatCounts;
    const allTotal =
      typeof state.dynamicCategoryTotal === 'number' ? state.dynamicCategoryTotal : globalTotal;

    const isCountryOrSubFilter =
      state.country !== 'all' || state.scope !== 'all' || state.region !== 'all' || state.publisher !== 'all';

    const orderedCategories = isCountryOrSubFilter
      ? [
          categories[0],
          ...categories
            .slice(1)
            .slice()
            .sort((a, b) => (catCounts[b.id] || 0) - (catCounts[a.id] || 0)),
        ]
      : categories;

    els.categoryPills.innerHTML = orderedCategories
      .map((cat) => {
        const cnt = cat.id === 'all' ? allTotal : catCounts[cat.id] || 0;
        const dimStyle = cat.id !== 'all' && cnt === 0 && state.category !== cat.id ? ' style="opacity:0.48;"' : '';
        return `
          <button class="pill ${state.category === cat.id ? 'active' : ''}" data-category="${esc(cat.id)}"${dimStyle}>
            <span>${cat.icon} ${esc(cat.label)}</span>
            <span class="pill-count">${cnt}</span>
          </button>`;
      })
      .join('');

    // 生活面向專區：僅在點選「🌿 生活」類別時才顯示！
    const showLifeSub = state.category === 'life';
    if (els.lifeSubtopicGroup) {
      els.lifeSubtopicGroup.classList.toggle('hidden', !showLifeSub);
    }

    const lifeSubtopics = state.meta.lifeSubtopics || [];
    if (showLifeSub && els.lifeSubtopicPills && lifeSubtopics.length) {
      els.lifeSubtopicPills.innerHTML = lifeSubtopics
        .map((sub) => {
          const isActive = state.lifeSubtopic === sub.id;
          return `
            <button class="pill ${isActive ? 'active' : ''}" data-life-subtopic="${esc(sub.id)}">
              <span>${sub.icon} ${esc(sub.label)}</span>
            </button>`;
        })
        .join('');
    }
  }

  function renderActiveFilterChips() {
    const chips = [];
    if (state.scope === 'domestic') chips.push({ key: 'scope', label: '範圍：國內新聞' });
    if (state.scope === 'international') chips.push({ key: 'scope', label: '範圍：國外新聞' });
    if (state.scope === 'favorites') chips.push({ key: 'scope', label: '範圍：⭐ 最愛國家' });
    if (state.region !== 'all') chips.push({ key: 'region', label: `地區：${state.region}` });
    if (state.country !== 'all') {
      const c = getCountryInfo(state.country);
      chips.push({ key: 'country', label: `國家：${c.flag} ${c.name}` });
    }
    if (state.publisher !== 'all') {
      const allCfgPubs = Object.values(state.meta?.publishersByCountry || {}).flat();
      const facetPub = (state.meta?.facets?.byPublisherByCountry || []).find(
        (x) => x.publisher_id === state.publisher
      );
      const p = allCfgPubs.find((x) => x.id === state.publisher);
      const pubName = p ? p.name : facetPub ? facetPub.publisher_name : state.publisher;
      chips.push({ key: 'publisher', label: `新聞媒體：${pubName}` });
    }
    if (state.category !== 'all') {
      const cat = (state.meta?.categories || []).find((x) => x.id === state.category);
      chips.push({ key: 'category', label: `分類：${cat ? cat.label : state.category}` });
    }
    if (state.lifeSubtopic !== 'all') {
      const sub = (state.meta?.lifeSubtopics || []).find((x) => x.id === state.lifeSubtopic);
      chips.push({ key: 'lifeSubtopic', label: `生活面向：${sub ? `${sub.icon} ${sub.label}` : state.lifeSubtopic}` });
    }
    if (state.q.trim()) {
      chips.push({ key: 'q', label: `關鍵字：「${state.q.trim()}」` });
    }

    if (!chips.length) {
      els.activeFiltersBar.classList.add('hidden');
      return;
    }
    els.activeFiltersBar.classList.remove('hidden');
    els.activeFilterChips.innerHTML = chips
      .map(
        (ch) => `
        <span class="active-chip">
          ${esc(ch.label)}
          <button data-remove-filter="${ch.key}" title="移除此篩選">✕</button>
        </span>`
      )
      .join('');
  }

  // ==================== RENDER ARTICLES GRID ====================
  function renderArticles(data) {
    const items = data.items || [];
    const total = data.total || 0;

    els.feedStats.textContent = `共找到 ${total} 篇新聞（第 ${data.page} / ${Math.max(data.totalPages, 1)} 頁）`;

    if (!items.length) {
      els.articlesGrid.innerHTML = '';
      els.paginationBar.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      if (state.scope === 'favorites' && !(state.meta?.favoriteCountries || []).length) {
        els.emptyTitle.textContent = '尚未加入任何最愛國家';
        els.emptyDesc.textContent = '請在上方「地區與國家」列表中，點擊國家右側的 ☆ 星號加入最愛國家！';
      } else {
        els.emptyTitle.textContent = '目前篩選條件下沒有符合的新聞';
        els.emptyDesc.textContent = '請嘗試切換其他國家、發布單位或新聞類別，或點擊右上角重新整理。';
      }
      return;
    }

    els.emptyState.classList.add('hidden');
    els.articlesGrid.innerHTML = items
      .map((item) => {
        const c = getCountryInfo(item.country_code);
        const hasCover = Boolean(item.cover_image);
        const imgCount = item.image_count || (hasCover ? 1 : 0);
        const fullLabel =
          item.full_scraped === 1
            ? `<span class="full-badge">✓ 已收錄全文${imgCount > 0 ? ` · ${imgCount} 張圖` : ''}</span>`
            : `<span class="full-badge pending">${IS_STATIC ? '新聞摘要' : '點擊即時抓取全文'}</span>`;

        return `
          <article class="article-card" data-article-id="${esc(item.id)}">
            ${
              hasCover
                ? `<div class="card-media">
                    <img src="${imgSrc(item.cover_image)}" referrerpolicy="no-referrer" alt="${esc(item.title)}" loading="lazy"
                      onerror="this.parentElement.classList.add('placeholder'); this.parentElement.innerHTML='📰';" />
                    <div class="card-badges-top">
                      <span class="badge-cat cat-${esc(item.category)}">${esc(item.category_label)}</span>
                      <span class="badge-country">${c.flag} ${esc(item.country_name)}</span>
                    </div>
                  </div>`
                : `<div class="card-media placeholder">
                    <span>📰</span>
                    <div class="card-badges-top">
                      <span class="badge-cat cat-${esc(item.category)}">${esc(item.category_label)}</span>
                      <span class="badge-country">${c.flag} ${esc(item.country_name)}</span>
                    </div>
                  </div>`
            }
            <div class="card-body">
              <div class="card-pub-row">
                <span class="publisher-tag">${esc(item.publisher_name)}</span>
                <span>${formatRelativeTime(item.published_at)}</span>
              </div>
              <h3 class="card-title">${esc(item.title)}</h3>
              <p class="card-summary">${esc(item.summary || '點擊閱讀完整抓取的新聞全文與相關圖片...')}</p>
              <div class="card-footer">
                ${fullLabel}
                <span>閱讀全文 →</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    renderPagination(data.page, data.totalPages);
    for (const item of items) {
      if (item && item.id) state.renderedItemsById.set(item.id, item);
    }
    schedulePrefetchVisible(items);
  }

  function renderPagination(currentPage, totalPages) {
    if (totalPages <= 1) {
      els.paginationBar.innerHTML = '';
      return;
    }
    const buttons = [];
    buttons.push(`<button class="page-btn" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>← 上一頁</button>`);

    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);
    if (start > 1) {
      buttons.push(`<button class="page-btn" data-page="1">1</button>`);
      if (start > 2) buttons.push(`<span style="padding:0 4px; color:var(--text-muted)">…</span>`);
    }
    for (let p = start; p <= end; p++) {
      buttons.push(`<button class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`);
    }
    if (end < totalPages) {
      if (end < totalPages - 1) buttons.push(`<span style="padding:0 4px; color:var(--text-muted)">…</span>`);
      buttons.push(`<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`);
    }

    buttons.push(`<button class="page-btn" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>下一頁 →</button>`);
    els.paginationBar.innerHTML = buttons.join('');
  }

  // ==================== ARTICLE READER MODAL ====================
  function renderArticlePreview(preview) {
    const c = getCountryInfo(preview.country_code);
    els.modalBadges.innerHTML = `
      <span class="badge-cat cat-${esc(preview.category)}">${esc(preview.category_label)}</span>
      <span class="pill" style="padding:3px 10px; font-size:0.76rem;">${c.flag} ${esc(preview.country_name)}</span>
      <span class="pill" style="padding:3px 10px; font-size:0.76rem; font-weight:700;">${esc(preview.publisher_name)}</span>
    `;
    els.modalOriginalLink.href = preview.url || '#';
    els.modalTitle.textContent = preview.title || '';
    els.modalMeta.innerHTML = `
      <span>📅 發布時間：${formatFullDate(preview.published_at)}</span>
      <span>⏳ 載入完整內文中...</span>
    `;
    if (preview.cover_image) {
      els.readerHeroImg.referrerPolicy = 'no-referrer';
      els.readerHeroImg.src = imgSrc(preview.cover_image);
      els.readerHeroImg.alt = preview.title || '';
      els.readerHeroImg.onerror = () => els.readerHero.classList.add('hidden');
      els.readerHero.classList.remove('hidden');
    } else {
      els.readerHero.classList.add('hidden');
    }
    els.readerContent.innerHTML = preview.summary
      ? `<p>${esc(preview.summary)}</p><p class="article-inline-loading">⏳ 正在載入完整新聞全文與圖片...</p>`
      : `<p class="article-inline-loading">⏳ 正在載入完整新聞全文與圖片...</p>`;
    els.readerGallery.classList.add('hidden');
    els.modalLoading.classList.add('hidden');
    els.readerArticle.classList.remove('hidden');
  }

  async function openArticleModal(articleId, forceRefresh = false) {
    state.currentModalArticleId = articleId;
    els.articleModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // 1. 0ms instant open if already in memory cache (hot bundle or prefetched)
    if (!forceRefresh && articleCache.has(articleId)) {
      renderArticleModal(articleCache.get(articleId));
      return;
    }

    // 2. 0ms optimistic preview so user sees title, image & summary immediately (zero blank spinner wait!)
    const preview = lookupArticleMeta(articleId);
    if (preview) {
      renderArticlePreview(preview);
    } else {
      els.modalLoading.innerHTML = '<div class="spinner"></div><p>載入文章全文與圖片中...</p>';
      els.modalLoading.classList.remove('hidden');
      els.readerArticle.classList.add('hidden');
      els.modalBadges.innerHTML = '';
    }

    try {
      const art = await fetchFullArticle(articleId, forceRefresh);
      if (state.currentModalArticleId !== articleId) return;
      renderArticleModal(art);
    } catch (err) {
      if (state.currentModalArticleId !== articleId) return;
      if (!preview) {
        els.modalLoading.innerHTML = `<p>載入文章失敗：${esc(err.message)}</p>`;
      }
    }
  }

  function renderArticleModal(art) {
    const c = getCountryInfo(art.country_code);
    els.modalBadges.innerHTML = `
      <span class="badge-cat cat-${esc(art.category)}">${esc(art.category_label)}</span>
      <span class="pill" style="padding:3px 10px; font-size:0.76rem;">${c.flag} ${esc(art.country_name)}</span>
      <span class="pill" style="padding:3px 10px; font-size:0.76rem; font-weight:700;">${esc(art.publisher_name)}</span>
    `;
    els.modalOriginalLink.href = art.url || '#';
    els.modalTitle.textContent = art.title;

    const images = Array.isArray(art.images) ? art.images : [];
    const wordCount = typeof art.word_count === 'number' ? art.word_count : (art.content_text || '').length;
    els.modalMeta.innerHTML = `
      <span>📅 發布時間：${formatFullDate(art.published_at)}</span>
      <span>📝 已抓取字數：${wordCount.toLocaleString()} 字</span>
      <span>🖼️ 圖片：${images.length} 張</span>
    `;

    const contentHtml = art.content_html || '';
    const coverAlreadyInline =
      art.cover_image &&
      (contentHtml.includes(encodeURIComponent(art.cover_image)) || contentHtml.includes(art.cover_image));

    if (art.cover_image && !coverAlreadyInline) {
      els.readerHeroImg.referrerPolicy = 'no-referrer';
      els.readerHeroImg.src = imgSrc(art.cover_image);
      els.readerHeroImg.alt = art.title;
      els.readerHeroImg.onerror = () => els.readerHero.classList.add('hidden');
      els.readerHero.classList.remove('hidden');
    } else {
      els.readerHero.classList.add('hidden');
    }

    if (contentHtml && contentHtml.trim().length > 20) {
      els.readerContent.innerHTML = contentHtml;
    } else if (art.content_text) {
      els.readerContent.innerHTML = art.content_text
        .split(/\n+/)
        .map((p) => `<p>${esc(p)}</p>`)
        .join('');
    } else {
      els.readerContent.innerHTML = `<p>${esc(art.summary || '原網站限制自動抓取完整內文，請點擊右上角「原文連結」閱讀。')}</p>`;
    }

    els.readerContent.querySelectorAll('img').forEach((img) => {
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        const fig = img.closest('figure');
        if (fig) fig.remove();
        else img.remove();
      };
      img.addEventListener('click', () => openLightbox(img.src, img.alt));
    });

    if (images.length > 0) {
      els.galleryCount.textContent = images.length;
      els.galleryGrid.innerHTML = images
        .map(
          (img) => `
          <figure class="gallery-item">
            <img src="${imgSrc(img.url)}" referrerpolicy="no-referrer" alt="${esc(img.alt || img.caption || art.title)}" loading="lazy"
              onerror="this.closest('figure').remove();" />
            ${img.caption || img.alt ? `<figcaption>${esc(img.caption || img.alt)}</figcaption>` : ''}
          </figure>`
        )
        .join('');
      els.galleryGrid.querySelectorAll('img').forEach((img) => {
        img.addEventListener('click', () => openLightbox(img.src, img.alt));
      });
      els.readerGallery.classList.remove('hidden');
    } else {
      els.readerGallery.classList.add('hidden');
    }

    els.modalLoading.classList.add('hidden');
    els.readerArticle.classList.remove('hidden');
  }

  function closeArticleModal() {
    els.articleModal.classList.add('hidden');
    document.body.style.overflow = '';
    state.currentModalArticleId = null;
  }

  function openLightbox(src, caption = '') {
    els.lightboxImg.referrerPolicy = 'no-referrer';
    els.lightboxImg.src = src;
    els.lightboxCaption.textContent = caption || '';
    els.imageLightbox.classList.remove('hidden');
  }

  function closeLightbox() {
    els.imageLightbox.classList.add('hidden');
    els.lightboxImg.src = '';
  }

  // ==================== SYNC DETAILS MODAL ====================
  function renderSyncModalContent() {
    const st = state.status || {};
    const lastFinish = st.lastRunFinishedAt ? formatFullDate(st.lastRunFinishedAt) : '首次抓取中';
    const nextRun = st.nextRunAt ? formatFullDate(st.nextRunAt) : '每 5 分鐘自動排程';
    const newCount = Number(st.lastNewCount || 0);
    const updatedCount = Number(st.lastUpdatedCount || 0);
    const prunedCount = Number(st.lastPrunedCount || 0);

    els.syncStatsGrid.innerHTML = `
      <div class="sync-stat-card">
        <span class="sync-stat-label">排程狀態</span>
        <span class="sync-stat-value green">${st.isRunning ? '抓取中...' : `每 ${st.intervalMinutes || 5} 分鐘自動抓取`}</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">本次新抓取新聞</span>
        <span class="sync-stat-value accent">${newCount} 篇</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">本次全文與圖片更新</span>
        <span class="sync-stat-value">${updatedCount} 篇</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">總收錄新聞（台21天/外14天）</span>
        <span class="sync-stat-value">${(st.totalActiveArticles || 0).toLocaleString()} 篇</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">正常新聞來源</span>
        <span class="sync-stat-value">${st.workingFeeds || 0} / ${st.totalFeeds || 0}</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">上次抓取完成</span>
        <span class="sync-stat-value" style="font-size:0.88rem;">${esc(lastFinish)}</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">預計下次自動抓取</span>
        <span class="sync-stat-value" style="font-size:0.88rem;">${esc(nextRun)}</span>
      </div>
      <div class="sync-stat-card">
        <span class="sync-stat-label">過期自動清理</span>
        <span class="sync-stat-value">${prunedCount} 篇</span>
      </div>
    ` +
      (IS_STATIC
        ? `<div class="sync-stat-card" style="grid-column: 1 / -1; background: var(--accent-blue-soft); border-color: var(--accent-blue);">
            <span class="sync-stat-label" style="color: var(--accent-blue); font-weight: 700;">ℹ️ GitHub 雲端排程說明</span>
            <span style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.55;">
              已設定雲端每 5 分鐘自動爬取並更新網站（搭配 cron-job.org 24 小時準時觸發 GitHub Actions）。
              若想立刻強制雲端抓取，可點此
              <a href="${esc(st.ghActionsUrl || 'https://github.com/kanghsin/news-hub/actions/workflows/deploy-pages.yml')}" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue); font-weight: 700; text-decoration: underline;">前往 GitHub Actions 點擊 Run workflow ↗</a>
            </span>
          </div>`
        : '');

    const freshList = Array.isArray(st.newArticles) && st.newArticles.length > 0 ? st.newArticles : [];
    let displayList = freshList;
    if (freshList.length > 0) {
      els.syncNewsHeading.textContent = `🆕 本次抓取到的新新聞（共 ${newCount} 篇，顯示最新 ${freshList.length} 篇大綱）`;
    } else {
      const fallback =
        Array.isArray(st.recentFetchedArticles) && st.recentFetchedArticles.length > 0
          ? st.recentFetchedArticles
          : (state.staticArticles || []).slice(0, 12);
      displayList = fallback;
      els.syncNewsHeading.textContent =
        newCount === 0
          ? '📋 本次檢查尚無新進新聞（以下為最近抓取到的新聞大綱）'
          : `🆕 最新抓取到的新聞大綱（${displayList.length} 篇）`;
    }

    if (!displayList.length) {
      els.syncNewsList.innerHTML =
        '<div class="topic-placeholder" style="padding:18px; text-align:center;">目前尚無抓取紀錄，請點擊右上角「立即抓取 / 同步」。</div>';
      return;
    }

    els.syncNewsList.innerHTML = displayList
      .map((item) => {
        const c = getCountryInfo(item.country_code);
        const outline = (item.summary || '').trim() || '點擊查看完整新聞內容與圖片...';
        return `
          <div class="sync-news-item" data-sync-article-id="${esc(item.id)}">
            <div class="sync-news-meta">
              <span class="badge-cat cat-${esc(item.category || 'world')}">${esc(item.category_label || '新聞')}</span>
              <span>${c.flag} ${esc(item.country_name || c.name)}</span>
              <span style="font-weight:700; color:var(--accent-blue);">${esc(item.publisher_name || '')}</span>
              <span>· ${formatRelativeTime(item.published_at)}</span>
            </div>
            <div class="sync-news-title">${esc(item.title)}</div>
            <p class="sync-news-summary">${esc(outline)}</p>
            <span class="sync-news-cta">點擊跳至該新聞全文 →</span>
          </div>`;
      })
      .join('');
  }

  async function openSyncModal() {
    els.syncModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderSyncModalContent();
    await pollStatus();
    renderSyncModalContent();
  }

  function closeSyncModal() {
    els.syncModal.classList.add('hidden');
    if (els.articleModal.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
  }

  // ==================== WELCOME COUNTRY PICKER MODAL ====================
  function applyDefaultCountrySelection(code) {
    state.scope = 'all';
    state.publisher = 'all';
    state.page = 1;

    if (!code || code === 'all') {
      state.region = 'all';
      state.country = 'all';
    } else if (code === 'TW' || code === 'US' || code === 'INTL') {
      state.region = 'all';
      state.country = code;
    } else {
      const info = getCountryInfo(code);
      state.region = info.region && info.region !== '全球' ? info.region : 'all';
      state.country = code;
    }
  }

  function renderWelcomeCountryGrid() {
    if (!els.welcomeCountryGrid) return;
    const countries = state.meta?.countries || PRESET_COUNTRIES;
    const facets = state.meta?.facets || null;
    const countryCounts = facets
      ? Object.fromEntries((facets.byCountry || []).map((r) => [r.country_code, Number(r.count)]))
      : null;
    const totalAll = countryCounts
      ? Object.values(countryCounts).reduce((s, n) => s + n, 0)
      : null;
    const savedDefault = localStorage.getItem(DEFAULT_COUNTRY_KEY) || state.country || 'all';

    const allCard = `
      <button type="button" class="welcome-country-card all-card ${savedDefault === 'all' ? 'active' : ''}" data-welcome-country="all">
        <span class="welcome-flag">🌐</span>
        <span class="welcome-name">全部國家（國內外一次瀏覽）</span>
        <span class="welcome-count">${totalAll !== null ? `共 ${totalAll.toLocaleString()} 篇` : '國內外完整收錄'}</span>
      </button>
    `;

    const countryCards = countries
      .map((c) => {
        const cnt = countryCounts ? countryCounts[c.code] || 0 : null;
        const isActive = savedDefault === c.code;
        return `
          <button type="button" class="welcome-country-card ${isActive ? 'active' : ''}" data-welcome-country="${esc(c.code)}">
            <span class="welcome-flag">${c.flag}</span>
            <span class="welcome-name">${esc(c.name)}</span>
            <span class="welcome-count">${cnt !== null ? `${cnt.toLocaleString()} 篇新聞` : '點擊優先瀏覽'}</span>
          </button>`;
      })
      .join('');

    els.welcomeCountryGrid.innerHTML = allCard + countryCards;
  }

  function openCountryWelcomeModal() {
    if (!els.countryWelcomeModal) return;
    renderWelcomeCountryGrid();
    if (els.rememberCountryCheckbox) {
      const skip = localStorage.getItem(SKIP_WELCOME_KEY);
      els.rememberCountryCheckbox.checked = skip !== '0';
    }
    els.countryWelcomeModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeCountryWelcomeModal() {
    if (!els.countryWelcomeModal) return;
    els.countryWelcomeModal.classList.add('hidden');
    if (
      els.articleModal.classList.contains('hidden') &&
      els.syncModal.classList.contains('hidden')
    ) {
      document.body.style.overflow = '';
    }
  }

  function handleWelcomeCountryPick(code) {
    const remember = els.rememberCountryCheckbox ? els.rememberCountryCheckbox.checked : true;
    try {
      localStorage.setItem(DEFAULT_COUNTRY_KEY, code);
      localStorage.setItem(SKIP_WELCOME_KEY, remember ? '1' : '0');
    } catch {
      // ignore storage errors
    }

    applyDefaultCountrySelection(code);
    closeCountryWelcomeModal();
    if (state.meta) {
      renderFilters();
      fetchArticles();
    }

    if (code === 'all') {
      showToast('已預設顯示全部國家新聞');
    } else {
      const c = getCountryInfo(code);
      showToast(`已預設切換至「${c.flag} ${c.name}」新聞`);
    }
  }

  // ==================== FAVORITE COUNTRY TOGGLE ====================
  async function handleToggleFavoriteCountry(code) {
    if (IS_STATIC) {
      const favs = getLocalFavorites();
      const idx = favs.indexOf(code);
      let favorited = false;
      if (idx >= 0) {
        favs.splice(idx, 1);
      } else {
        favs.push(code);
        favorited = true;
      }
      setLocalFavorites(favs);
      if (state.meta) state.meta.favoriteCountries = favs;
      const c = getCountryInfo(code);
      showToast(favorited ? `⭐ 已將「${c.flag} ${c.name}」加入最愛國家` : `已將「${c.flag} ${c.name}」移出最愛國家`);
      renderFilters();
      if (state.scope === 'favorites') {
        state.page = 1;
        fetchArticles();
      }
      return;
    }

    const res = await fetch(`/api/favorites/countries/${encodeURIComponent(code)}/toggle`, {
      method: 'POST',
    });
    if (!res.ok) return;
    const data = await res.json();
    if (state.meta) {
      state.meta.favoriteCountries = data.favorites;
    }
    const c = getCountryInfo(code);
    showToast(data.favorited ? `⭐ 已將「${c.flag} ${c.name}」加入最愛國家` : `已將「${c.flag} ${c.name}」移出最愛國家`);
    renderFilters();
    if (state.scope === 'favorites') {
      state.page = 1;
      fetchArticles();
    }
  }

  // ==================== FILTER RESET ====================
  function resetAllFilters() {
    state.scope = 'all';
    state.region = 'all';
    state.country = 'all';
    state.publisher = 'all';
    state.category = 'all';
    state.lifeSubtopic = 'all';
    state.q = '';
    state.page = 1;
    els.searchInput.value = '';
    els.clearSearchBtn.classList.add('hidden');
    renderFilters();
    fetchArticles();
  }

  // ==================== EVENT LISTENERS ====================
  els.brandHome.addEventListener('click', () => {
    if (state.appMode === 'acg') {
      resetAcgFilters();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    resetAllFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  let searchTimer = null;
  function executeSearchAndJump() {
    clearTimeout(searchTimer);
    const val = els.searchInput.value.trim();
    els.clearSearchBtn.classList.toggle('hidden', !val);

    if (state.appMode === 'acg') {
      acgState.category = 'all';
      acgState.region = 'all';
      acgState.publisher = 'all';
      acgState.q = val;
      acgState.page = 1;
      renderAcgFilters();
      fetchAcgArticles();
      if (els.acgFeedSection) {
        els.acgFeedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    // Clear all current lower filters when user submits search via Enter or Search button
    state.scope = 'all';
    state.region = 'all';
    state.country = 'all';
    state.publisher = 'all';
    state.category = 'all';
    state.lifeSubtopic = 'all';
    state.q = val;
    state.page = 1;

    renderFilters();
    fetchArticles();

    if (els.feedSection) {
      els.feedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  if (els.searchForm) {
    els.searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      executeSearchAndJump();
    });
  }

  els.searchInput.addEventListener('input', () => {
    const val = els.searchInput.value;
    els.clearSearchBtn.classList.toggle('hidden', !val);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (state.appMode === 'acg') {
        acgState.q = val;
        acgState.page = 1;
        fetchAcgArticles();
        return;
      }
      state.q = val;
      state.page = 1;
      fetchArticles();
    }, 300);
  });

  els.clearSearchBtn.addEventListener('click', () => {
    els.searchInput.value = '';
    els.clearSearchBtn.classList.add('hidden');
    if (state.appMode === 'acg') {
      acgState.q = '';
      acgState.page = 1;
      fetchAcgArticles();
      return;
    }
    state.q = '';
    state.page = 1;
    fetchArticles();
  });

  if (els.openCountryPickerBtn) {
    els.openCountryPickerBtn.addEventListener('click', openCountryWelcomeModal);
  }
  if (els.countryWelcomeCloseBtn) {
    els.countryWelcomeCloseBtn.addEventListener('click', closeCountryWelcomeModal);
  }
  if (els.countryWelcomeModal) {
    els.countryWelcomeModal.addEventListener('click', (e) => {
      if (e.target === els.countryWelcomeModal) closeCountryWelcomeModal();
    });
  }

  if (els.syncPill) {
    els.syncPill.addEventListener('click', openSyncModal);
  }
  if (els.syncModalCloseBtn) {
    els.syncModalCloseBtn.addEventListener('click', closeSyncModal);
  }
  if (els.syncModal) {
    els.syncModal.addEventListener('click', (e) => {
      if (e.target === els.syncModal) closeSyncModal();
    });
  }
  if (els.syncModalRefreshBtn) {
    els.syncModalRefreshBtn.addEventListener('click', async () => {
      els.manualScrapeBtn.click();
      setTimeout(() => {
        if (!els.syncModal.classList.contains('hidden')) renderSyncModalContent();
      }, 800);
    });
  }

  els.manualScrapeBtn.addEventListener('click', async () => {
    if (IS_STATIC) {
      els.manualScrapeBtn.disabled = true;
      await Promise.all([fetchMeta(true), fetchTrending(true), state.appMode === 'acg' ? loadAcgData(true) : Promise.resolve()]);
      fetchArticles();
      els.manualScrapeBtn.disabled = false;
      showToast('已同步最新新聞資料（雲端每 5 分鐘自動爬取更新）');
      return;
    }
    els.manualScrapeBtn.disabled = true;
    const res = await fetch('/api/scrape/trigger', { method: 'POST' });
    const data = await res.json();
    showToast(data.message || '已觸發抓取');
    await pollStatus();
  });

  document.querySelectorAll('.scope-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scope = btn.dataset.scope;
      state.country = 'all';
      state.region = 'all';
      state.publisher = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
    });
  });

  document.querySelectorAll('[data-quick-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetScope = btn.dataset.quickScope;
      if (targetScope === 'domestic') {
        state.scope = 'all';
        state.region = 'all';
        state.country = 'TW';
      } else {
        state.scope = 'international';
        state.region = 'all';
        state.country = 'all';
      }
      state.publisher = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
      document.getElementById('filterDock').scrollIntoView({ behavior: 'smooth' });
    });
  });

  if (els.quickLifeBtn) {
    els.quickLifeBtn.addEventListener('click', () => {
      state.scope = 'all';
      state.country = 'all';
      state.region = 'all';
      state.publisher = 'all';
      state.category = 'life';
      state.lifeSubtopic = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
      document.getElementById('filterDock').scrollIntoView({ behavior: 'smooth' });
    });
  }

  els.daysSelect.addEventListener('change', async () => {
    state.days = Number(els.daysSelect.value) || 21;
    state.page = 1;
    if (IS_STATIC && state.meta) {
      state.meta.facets = computeStaticFacets(state.staticArticles, state.days);
      renderFilters();
      fetchArticles();
    } else {
      await fetchMeta();
      fetchArticles();
    }
  });

  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    state.page = 1;
    fetchArticles();
  });

  document.addEventListener('click', (e) => {
    const welcomeCountryBtn = e.target.closest('[data-welcome-country]');
    if (welcomeCountryBtn) {
      handleWelcomeCountryPick(welcomeCountryBtn.dataset.welcomeCountry);
      return;
    }

    const favBtn = e.target.closest('[data-fav-toggle]');
    if (favBtn) {
      e.stopPropagation();
      handleToggleFavoriteCountry(favBtn.dataset.favToggle);
      return;
    }

    const areaShortcutBtn = e.target.closest('[data-area-shortcut]');
    if (areaShortcutBtn) {
      const val = areaShortcutBtn.dataset.areaShortcut;
      state.region = 'all';
      state.publisher = 'all';
      if (val === 'all') {
        state.scope = 'all';
        state.country = 'all';
      } else if (val === 'favorites') {
        state.scope = 'favorites';
        state.country = 'all';
      } else {
        state.scope = 'all';
        state.country = val; // 'TW', 'US', 'INTL'
      }
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const countryBtn = e.target.closest('[data-country]');
    if (countryBtn) {
      state.country = countryBtn.dataset.country;
      state.publisher = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const regionBtn = e.target.closest('[data-region]');
    if (regionBtn) {
      state.region = regionBtn.dataset.region;
      state.scope = 'all';
      state.country = 'all';
      state.publisher = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const pubBtn = e.target.closest('[data-publisher]');
    if (pubBtn) {
      state.publisher = pubBtn.dataset.publisher;
      const pubCountry = pubBtn.dataset.pubCountry;
      if (state.publisher !== 'all' && pubCountry && state.country === 'all' && state.scope !== 'favorites') {
        state.country = pubCountry;
        state.region = 'all';
      }
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const catBtn = e.target.closest('[data-category]');
    if (catBtn) {
      state.category = catBtn.dataset.category;
      if (state.category !== 'life') state.lifeSubtopic = 'all';
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const lifeSubBtn = e.target.closest('[data-life-subtopic]');
    if (lifeSubBtn) {
      const subId = lifeSubBtn.dataset.lifeSubtopic;
      state.category = 'life';
      state.lifeSubtopic = subId;
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const lifeTopicBtn = e.target.closest('[data-life-topic]');
    if (lifeTopicBtn) {
      const kw = lifeTopicBtn.dataset.lifeTopic;
      state.scope = 'all';
      state.category = 'life';
      state.lifeSubtopic = 'all';
      state.q = kw;
      state.page = 1;
      els.searchInput.value = kw;
      els.clearSearchBtn.classList.remove('hidden');
      renderFilters();
      fetchArticles();
      document.getElementById('filterDock').scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const topicBtn = e.target.closest('[data-topic]');
    if (topicBtn) {
      const kw = topicBtn.dataset.topic;
      const sc = topicBtn.dataset.scope;
      state.scope = sc || 'all';
      state.q = kw;
      state.country = 'all';
      state.region = 'all';
      state.publisher = 'all';
      state.page = 1;
      els.searchInput.value = kw;
      els.clearSearchBtn.classList.remove('hidden');
      renderFilters();
      fetchArticles();
      document.getElementById('filterDock').scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const remBtn = e.target.closest('[data-remove-filter]');
    if (remBtn) {
      const k = remBtn.dataset.removeFilter;
      if (k === 'q') {
        state.q = '';
        els.searchInput.value = '';
        els.clearSearchBtn.classList.add('hidden');
      } else {
        state[k] = 'all';
      }
      state.page = 1;
      renderFilters();
      fetchArticles();
      return;
    }

    const pageBtn = e.target.closest('[data-page]');
    if (pageBtn && !pageBtn.disabled) {
      state.page = Number(pageBtn.dataset.page);
      fetchArticles();
      document.getElementById('filterDock').scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const syncArtItem = e.target.closest('[data-sync-article-id]');
    if (syncArtItem) {
      const id = syncArtItem.dataset.syncArticleId;
      closeSyncModal();
      if (els.feedSection) {
        els.feedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      openArticleModal(id, false);
      return;
    }

    const card = e.target.closest('[data-article-id]');
    if (card) {
      openArticleModal(card.dataset.articleId, false);
    }
  });

  // Instant prefetch when finger touches (mobile) or pointer hovers (desktop) a card
  document.addEventListener(
    'touchstart',
    (e) => {
      const card = e.target.closest('[data-article-id]');
      if (card) prefetchArticle(card.dataset.articleId);
    },
    { passive: true }
  );
  document.addEventListener(
    'pointerenter',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const card = e.target.closest && e.target.closest('[data-article-id]');
      if (card) prefetchArticle(card.dataset.articleId);
    },
    true
  );

  els.resetFiltersBtn.addEventListener('click', resetAllFilters);
  els.emptyResetBtn.addEventListener('click', resetAllFilters);

  els.modalCloseBtn.addEventListener('click', closeArticleModal);
  els.articleModal.addEventListener('click', (e) => {
    if (e.target === els.articleModal) closeArticleModal();
  });
  els.modalRescrapeBtn.addEventListener('click', () => {
    if (state.currentModalArticleId) {
      openArticleModal(state.currentModalArticleId, true);
    }
  });
  els.readerHeroImg.addEventListener('click', () => {
    openLightbox(els.readerHeroImg.src, els.readerHeroImg.alt);
  });

  els.lightboxClose.addEventListener('click', closeLightbox);
  els.imageLightbox.addEventListener('click', (e) => {
    if (e.target === els.imageLightbox) closeLightbox();
  });

  // Floating Back-to-Top button + zero-flicker native CSS sticky search offset on mobile
  function syncMobileStickyOffset() {
    if (!els.siteHeader || !els.searchForm) return;
    if (window.innerWidth <= 768) {
      const headerRect = els.siteHeader.getBoundingClientRect();
      const searchRect = els.searchForm.getBoundingClientRect();
      const offset = Math.max(0, Math.round(searchRect.top - headerRect.top - 8));
      els.siteHeader.style.setProperty('--mobile-sticky-top', `-${offset}px`);
    } else {
      els.siteHeader.style.removeProperty('--mobile-sticky-top');
    }
  }

  function handleWindowScroll() {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const showFab = y > 0;
    if (els.backToTopBtn) {
      els.backToTopBtn.classList.toggle('visible', showFab);
    }
    if (els.mobileRefreshBtn) {
      els.mobileRefreshBtn.classList.toggle('visible', showFab);
    }
  }

  window.addEventListener('scroll', handleWindowScroll, { passive: true });
  window.addEventListener('resize', syncMobileStickyOffset, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncMobileStickyOffset).catch(() => {});
  }
  if (els.mobileRefreshBtn) {
    els.mobileRefreshBtn.addEventListener('click', async () => {
      if (els.mobileRefreshBtn.disabled) return;
      els.mobileRefreshBtn.disabled = true;
      els.mobileRefreshBtn.classList.add('spinning');
      try {
        if (state.appMode === 'acg') {
          await loadAcgData(true);
          showToast('已重新整理最新遊戲動漫快訊');
        } else {
          await Promise.all([fetchMeta(true), fetchTrending(true)]);
          renderFilters();
          await fetchArticles();
          showToast('已重新整理最新新聞');
        }
      } catch {
        showToast('重新整理失敗，請稍後再試');
      } finally {
        els.mobileRefreshBtn.classList.remove('spinning');
        els.mobileRefreshBtn.disabled = false;
      }
    });
  }
  if (els.backToTopBtn) {
    els.backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  syncMobileStickyOffset();
  handleWindowScroll();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.imageLightbox.classList.contains('hidden')) closeLightbox();
      else if (!els.articleModal.classList.contains('hidden')) closeArticleModal();
      else if (els.syncModal && !els.syncModal.classList.contains('hidden')) closeSyncModal();
      else if (els.countryWelcomeModal && !els.countryWelcomeModal.classList.contains('hidden')) closeCountryWelcomeModal();
    }
  });

  // ==================== TRENDING COLLAPSE (Desktop expanded, Mobile collapsed initially) ====================
  function setTrendingCollapsed(collapsed) {
    if (!els.trendingSection || !els.trendingToggleBtn) return;
    els.trendingSection.classList.toggle('collapsed', collapsed);
    els.trendingToggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    els.trendingToggleBtn.textContent = collapsed ? '展開今日趨勢 ▾' : '收合 ▴';
  }

  function initTrendingCollapseState() {
    // Desktop (> 768px) stays expanded on refresh; Mobile (<= 768px) starts collapsed
    const startCollapsed = window.innerWidth <= 768;
    setTrendingCollapsed(startCollapsed);
  }

  if (els.trendingHeader) {
    els.trendingHeader.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const isCurrentlyCollapsed = els.trendingSection.classList.contains('collapsed');
      setTrendingCollapsed(!isCurrentlyCollapsed);
    });
  }

  // ==================== ACG / GAMING / ANIME / VTUBER MODE ====================
  function setAcgSectionCollapsed(sectionEl, btnEl, collapsed, expandLabel) {
    if (!sectionEl || !btnEl) return;
    sectionEl.classList.toggle('collapsed', collapsed);
    btnEl.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btnEl.textContent = collapsed ? `${expandLabel} ▾` : '收合 ▴';
  }

  if (els.acgTrendingHeader) {
    els.acgTrendingHeader.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const cur = els.acgTrendingSection.classList.contains('collapsed');
      setAcgSectionCollapsed(els.acgTrendingSection, els.acgTrendingToggleBtn, !cur, '展開焦點');
    });
  }
  if (els.acgSocialHeader) {
    els.acgSocialHeader.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const cur = els.acgSocialSection.classList.contains('collapsed');
      setAcgSectionCollapsed(els.acgSocialSection, els.acgSocialToggleBtn, !cur, '展開官方社群');
    });
  }

  function switchAppMode(mode) {
    const nextMode = mode === 'acg' ? 'acg' : 'general';
    state.appMode = nextMode;
    const isAcg = nextMode === 'acg';

    document.querySelectorAll('[data-app-mode]').forEach((btn) => {
      if (btn.classList.contains('mode-tab')) {
        const active = btn.dataset.appMode === nextMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
    });

    if (els.trendingSection) els.trendingSection.classList.toggle('hidden', isAcg);
    if (els.filterDock) els.filterDock.classList.toggle('hidden', isAcg);
    if (els.feedSection) els.feedSection.classList.toggle('hidden', isAcg);
    if (els.acgModeRoot) els.acgModeRoot.classList.toggle('hidden', !isAcg);

    if (els.searchInput) {
      els.searchInput.placeholder = isAcg
        ? '搜尋動畫、漫畫、遊戲、VTuber、官方快訊...'
        : '搜尋新聞標題、內文、關鍵字或媒體...';
      els.searchInput.value = isAcg ? acgState.q : state.q;
      els.clearSearchBtn.classList.toggle('hidden', !els.searchInput.value);
    }

    try {
      if (isAcg) {
        if (location.hash !== '#acg') history.replaceState(null, '', '#acg');
      } else if (location.hash === '#acg') {
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch {}

    syncMobileStickyOffset();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (isAcg) {
      // On mobile collapse ACG trending initially so cards & official social wall stay front-and-center
      if (!acgState.loaded && window.innerWidth <= 768) {
        setAcgSectionCollapsed(els.acgTrendingSection, els.acgTrendingToggleBtn, true, '展開焦點');
      }
      if (!acgState.loaded) {
        loadAcgData(false);
      }
    }
  }

  async function loadAcgData(bustCache = false) {
    if (acgState.loading) return;
    acgState.loading = true;
    try {
      if (IS_STATIC) {
        const bootVer = window.__NEWS_HUB_BOOT__?.meta?.generatedAt || '';
      const qs = bustCache ? `?t=${Date.now()}` : bootVer ? `?v=${bootVer}` : '';
        const [meta, articles] = await Promise.all([
          fastFetchJson(`./data/acg-meta.json${qs}`, 4000, 2),
          fastFetchJson(`./data/acg-articles.json${qs}`, 6000, 2),
        ]);
        if (meta) acgState.meta = meta;
        if (Array.isArray(articles)) {
          acgState.articles = articles;
          acgState.articlesById = new Map(articles.map((a) => [a.id, a]));
        }
        acgState.loaded = true;
        renderAcgAll();
        // Preload first 60 full ACG articles immediately for 0ms click open!
        loadChunk('acg-0', bustCache);
      } else {
        const metaRes = await fetch('/api/acg/meta');
        if (metaRes.ok) acgState.meta = await metaRes.json();
        acgState.loaded = true;
        renderAcgAll();
      }
    } catch {
      if (els.acgFeedStats) els.acgFeedStats.textContent = '載入遊戲動漫快訊失敗，請點重新整理重試';
    } finally {
      acgState.loading = false;
    }
  }

  function renderAcgOfficialSocialWall() {
    if (!els.acgOfficialSocialWall || !acgState.meta) return;
    const agencies = acgState.meta.vtuberAgencies || [];
    const links = acgState.meta.officialSocialLinks || [];

    // 1. VTuber Agencies interactive talent X picker
    let vtuberHtml = '';
    if (agencies.length) {
      const selectedAgency = agencies.find((a) => a.id === acgState.activeAgencyId) || null;
      const agencyBtns = agencies
        .map((a) => {
          const totalTalents = (a.groups || []).reduce((sum, g) => sum + (g.talents?.length || 0), 0);
          const isOpen = acgState.activeAgencyId === a.id;
          return `
            <button
              type="button"
              class="vtuber-agency-btn ${isOpen ? 'active' : ''}"
              style="--agency-color:${a.color || '#8b5cf6'};"
              data-vtuber-agency="${esc(a.id)}"
              aria-expanded="${isOpen ? 'true' : 'false'}"
            >
              <span>${a.icon || '🎤'}</span>
              <span>${esc(a.shortName || a.name)}</span>
              <span class="agency-count">(${totalTalents}人) ${isOpen ? '▴' : '▾'}</span>
            </button>`;
        })
        .join('');

      let drawerHtml = '';
      if (selectedAgency) {
        const groupsHtml = (selectedAgency.groups || [])
          .map(
            (g) => `
            <div>
              <div class="vtuber-talent-group-label">${esc(g.label)}</div>
              <div class="vtuber-talent-grid">
                ${(g.talents || [])
                  .map(
                    (t) => `
                  <a class="acg-social-chip platform-x" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">
                    <span class="soc-icon">𝕏</span>
                    <span>${esc(t.name)}</span>
                    <span class="soc-handle">${esc(t.handle)}</span>
                  </a>`
                  )
                  .join('')}
              </div>
            </div>`
          )
          .join('');

        drawerHtml = `
          <div class="vtuber-talent-drawer" style="--agency-color:${selectedAgency.color || '#8b5cf6'};">
            <div class="vtuber-drawer-header">
              <div class="vtuber-drawer-title">
                <span>${selectedAgency.icon || '🎤'}</span>
                <span>${esc(selectedAgency.name)} — 所屬藝人官方推特</span>
              </div>
              <div class="vtuber-drawer-actions">
                <a class="acg-social-chip platform-x" href="${esc(selectedAgency.officialX)}" target="_blank" rel="noopener noreferrer">
                  <span class="soc-icon">𝕏</span>
                  <span>事務所官帳</span>
                  <span class="soc-handle">${esc(selectedAgency.officialHandle)}</span>
                </a>
                ${
                  selectedAgency.officialSite
                    ? `<a class="btn-ghost small" href="${esc(selectedAgency.officialSite)}" target="_blank" rel="noopener noreferrer">🌐 官網 ↗</a>`
                    : ''
                }
                ${
                  selectedAgency.searchKeyword
                    ? `<button type="button" class="btn-ghost small" data-acg-topic="${esc(selectedAgency.searchKeyword)}">🔍 看相關快訊</button>`
                    : ''
                }
                <button type="button" class="btn-ghost small" data-vtuber-agency="${esc(selectedAgency.id)}">收合 ✕</button>
              </div>
            </div>
            ${groupsHtml}
          </div>`;
      }

      vtuberHtml = `
        <div class="acg-social-group">
          <div class="acg-social-group-title">🎤 VTuber 事務所（點選公司展開所屬藝人官方 X / 推特選單）</div>
          <div class="vtuber-agency-row">${agencyBtns}</div>
          ${drawerHtml}
        </div>`;
    }

    // 2. Games & Anime official X / Facebook links
    const groups = new Map();
    for (const item of links) {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    }
    const otherGroupsHtml = [...groups.entries()]
      .map(
        ([groupName, items]) => `
        <div class="acg-social-group">
          <div class="acg-social-group-title">${esc(groupName)}</div>
          <div class="acg-social-chips">
            ${items
              .map(
                (it) => `
              <a class="acg-social-chip platform-${esc(it.platform)}" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">
                <span class="soc-icon">${it.platform === 'x' ? '𝕏' : 'f'}</span>
                <span>${esc(it.name)}</span>
                <span class="soc-handle">${esc(it.handle)}</span>
              </a>`
              )
              .join('')}
          </div>
        </div>`
      )
      .join('');

    els.acgOfficialSocialWall.innerHTML = vtuberHtml + otherGroupsHtml;
  }

  function renderAcgTrending() {
    if (!acgState.meta || !els.acgHotTopics || !els.acgTrendingList) return;
    const tr = acgState.meta.trending || {};
    const topics = tr.hotTopics || [];
    const arts = tr.articles || [];

    els.acgHotTopics.innerHTML = topics.length
      ? topics
          .map(
            (t) => `
          <button type="button" class="topic-tag" data-acg-topic="${esc(t.keyword)}">
            #${esc(t.keyword)} <small>(${t.articleCount})</small>
          </button>`
          )
          .join('')
      : '<span class="topic-placeholder">尚無跨媒體動漫遊戲熱詞</span>';

    els.acgTrendingList.innerHTML = arts.length
      ? arts
          .slice(0, 6)
          .map((art) => {
            if (art && art.id) state.renderedItemsById.set(art.id, art);
            return `
            <article class="acg-trend-card" data-article-id="${esc(art.id)}">
              ${
                art.cover_image
                  ? `<img class="acg-trend-thumb" src="${imgSrc(art.cover_image)}" referrerpolicy="no-referrer" alt="${esc(art.title)}" loading="lazy" onerror="this.style.display='none'" />`
                  : ''
              }
              <div class="acg-trend-info">
                <div class="acg-trend-meta">
                  <span class="badge-cat cat-${esc(art.category || 'game')}" style="padding:1px 6px; font-size:0.68rem;">${esc(art.category_label || '動漫遊戲')}</span>
                  <span>${esc(art.publisher_name)}</span>
                  <span>· ${formatRelativeTime(art.published_at)}</span>
                </div>
                <div class="acg-trend-title">${esc(art.title)}</div>
              </div>
            </article>`;
          })
          .join('')
      : '<span class="topic-placeholder">正在收集最新動漫遊戲焦點...</span>';
  }

  function renderAcgFilters() {
    if (!acgState.meta) return;
    const cats = acgState.meta.categories || [];
    const regions = acgState.meta.regions || [];
    const pubs = acgState.meta.publishers || [];
    const facets = acgState.meta.facets || {};

    // Dynamic counts based on current region/publisher/search when in static mode
    const catCounts = {};
    const regCounts = {};
    const pubCounts = {};
    let totalMatching = 0;

    if (IS_STATIC) {
      const qLower = acgState.q.trim().toLowerCase();
      for (const a of acgState.articles) {
        if (qLower) {
          const hay = `${a.title} ${a.summary || ''} ${a.publisher_name || ''}`.toLowerCase();
          if (!hay.includes(qLower)) continue;
        }
        regCounts[a.country_code] = (regCounts[a.country_code] || 0) + 1;
        if (acgState.region !== 'all' && a.country_code !== acgState.region) continue;
        pubCounts[a.publisher_id] = (pubCounts[a.publisher_id] || 0) + 1;
        if (acgState.publisher !== 'all' && a.publisher_id !== acgState.publisher) continue;
        catCounts[a.category] = (catCounts[a.category] || 0) + 1;
        totalMatching++;
      }
    } else {
      for (const r of facets.byCategory || []) catCounts[r.category] = Number(r.count) || 0;
      for (const r of facets.byRegion || []) regCounts[r.country_code] = Number(r.count) || 0;
      for (const r of facets.byPublisher || []) pubCounts[r.publisher_id] = Number(r.count) || 0;
      totalMatching = Number(facets.total || 0);
    }

    if (els.acgTotalPill) {
      const allCount = IS_STATIC ? acgState.articles.length : Number(facets.total || 0);
      els.acgTotalPill.textContent = `🎮 已收錄 ${allCount.toLocaleString()} 篇動漫遊戲快訊`;
    }

    if (els.acgCategoryPills) {
      els.acgCategoryPills.innerHTML = cats
        .map((c) => {
          const cnt = c.id === 'all' ? totalMatching : catCounts[c.id] || 0;
          const active = acgState.category === c.id;
          return `
            <button type="button" class="pill ${active ? 'active' : ''}" data-acg-category="${esc(c.id)}">
              <span>${c.icon} ${esc(c.label)}</span>
              <span class="pill-count">${cnt}</span>
            </button>`;
        })
        .join('');
    }

    if (els.acgRegionPills) {
      const totalAllRegions = Object.values(regCounts).reduce((s, n) => s + n, 0);
      els.acgRegionPills.innerHTML = regions
        .map((r) => {
          const cnt = r.code === 'all' ? totalAllRegions : regCounts[r.code] || 0;
          const active = acgState.region === r.code;
          return `
            <button type="button" class="pill ${active ? 'active' : ''}" data-acg-region="${esc(r.code)}">
              <span>${r.flag} ${esc(r.name)}</span>
              <span class="pill-count">${cnt}</span>
            </button>`;
        })
        .join('');
    }

    if (els.acgPublisherPills) {
      const visiblePubs = pubs
        .filter((p) => acgState.region === 'all' || p.countryCode === acgState.region)
        .map((p) => ({ ...p, count: pubCounts[p.id] || 0 }))
        .filter((p) => p.count > 0)
        .sort((a, b) => b.count - a.count);

      const allPubCnt = visiblePubs.reduce((s, p) => s + p.count, 0);
      els.acgPublisherPills.innerHTML =
        `<button type="button" class="pill ${acgState.publisher === 'all' ? 'active' : ''}" data-acg-publisher="all">全部媒體／官帳 <span class="pill-count">${allPubCnt}</span></button>` +
        visiblePubs
          .map(
            (p) => `
            <button type="button" class="pill ${acgState.publisher === p.id ? 'active' : ''}" data-acg-publisher="${esc(p.id)}">
              <span class="pub-dot" style="background:${p.color}"></span>
              <span>${esc(p.name)}</span>
              <span class="pill-count">${p.count}</span>
            </button>`
          )
          .join('');
    }

    // Active filter chips
    if (els.acgActiveFiltersBar && els.acgActiveFilterChips) {
      const chips = [];
      if (acgState.category !== 'all') {
        const cObj = cats.find((x) => x.id === acgState.category);
        chips.push({ key: 'category', label: `分類：${cObj ? cObj.label : acgState.category}` });
      }
      if (acgState.region !== 'all') {
        const rObj = regions.find((x) => x.code === acgState.region);
        chips.push({ key: 'region', label: `地區：${rObj ? rObj.name : acgState.region}` });
      }
      if (acgState.publisher !== 'all') {
        const pObj = pubs.find((x) => x.id === acgState.publisher);
        chips.push({ key: 'publisher', label: `來源：${pObj ? pObj.name : acgState.publisher}` });
      }
      if (acgState.q.trim()) {
        chips.push({ key: 'q', label: `搜尋：「${acgState.q.trim()}」` });
      }
      els.acgActiveFiltersBar.classList.toggle('hidden', chips.length === 0);
      els.acgActiveFilterChips.innerHTML = chips
        .map(
          (ch) =>
            `<span class="active-chip">${esc(ch.label)} <button type="button" data-acg-remove-filter="${esc(ch.key)}">✕</button></span>`
        )
        .join('');
    }
  }

  async function fetchAcgArticles() {
    let data;
    if (IS_STATIC) {
      const qLower = acgState.q.trim().toLowerCase();
      let list = acgState.articles.filter((a) => {
        if (acgState.category !== 'all' && a.category !== acgState.category) return false;
        if (acgState.region !== 'all' && a.country_code !== acgState.region) return false;
        if (acgState.publisher !== 'all' && a.publisher_id !== acgState.publisher) return false;
        if (qLower) {
          const hay = `${a.title} ${a.summary || ''} ${a.publisher_name || ''}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      });
      list = [...list].sort((a, b) =>
        acgState.sort === 'trending'
          ? (b.trend_score || 0) - (a.trend_score || 0) || b.published_at - a.published_at
          : b.published_at - a.published_at
      );
      const total = list.length;
      const totalPages = Math.ceil(total / acgState.limit);
      const safePage = Math.min(Math.max(acgState.page, 1), Math.max(totalPages, 1));
      const offset = (safePage - 1) * acgState.limit;
      data = {
        items: list.slice(offset, offset + acgState.limit),
        total,
        page: safePage,
        totalPages,
      };
    } else {
      const params = new URLSearchParams();
      if (acgState.category !== 'all') params.set('category', acgState.category);
      if (acgState.region !== 'all') params.set('country', acgState.region);
      if (acgState.publisher !== 'all') params.set('publisher', acgState.publisher);
      if (acgState.q.trim()) params.set('q', acgState.q.trim());
      params.set('sort', acgState.sort);
      params.set('page', String(acgState.page));
      params.set('limit', String(acgState.limit));
      const res = await fetch(`/api/acg/articles?${params.toString()}`);
      if (!res.ok) return;
      data = await res.json();
    }

    renderAcgArticles(data);
  }

  function renderAcgArticles(data) {
    const items = data.items || [];
    const total = Number(data.total || 0);
    if (els.acgFeedStats) {
      els.acgFeedStats.innerHTML = `共 <strong>${total.toLocaleString()}</strong> 篇動漫遊戲快訊 · 第 ${data.page} / ${Math.max(data.totalPages, 1)} 頁`;
    }

    if (!items.length) {
      els.acgArticlesGrid.innerHTML = '';
      els.acgEmptyState.classList.remove('hidden');
      els.acgPaginationBar.innerHTML = '';
      return;
    }
    els.acgEmptyState.classList.add('hidden');

    const regFlag = { TW: '🇹🇼', JP: '🇯🇵', GLOBAL: '🌍' };
    els.acgArticlesGrid.innerHTML = items
      .map((item) => {
        state.renderedItemsById.set(item.id, item);
        const flag = regFlag[item.country_code] || '🎮';
        const imgCount = Number(item.image_count || 0);
        const badgeText = item.category === 'social' ? '官方快訊' : '✓ 全文收錄';
        return `
          <article class="article-card" data-article-id="${esc(item.id)}">
            ${
              item.cover_image
                ? `<div class="card-media">
                    <img src="${imgSrc(item.cover_image)}" referrerpolicy="no-referrer" alt="${esc(item.title)}" loading="lazy"
                      onerror="this.parentElement.classList.add('placeholder'); this.remove();" />
                    <div class="card-badges-top">
                      <span class="badge-cat cat-${esc(item.category)}">${esc(item.category_label)}</span>
                      <span class="badge-country">${flag} ${esc(item.country_name || '')}</span>
                    </div>
                    ${imgCount > 1 ? `<span class="badge-imgs">🖼️ ${imgCount}</span>` : ''}
                  </div>`
                : `<div class="card-media placeholder">
                    <span>🎮</span>
                    <div class="card-badges-top">
                      <span class="badge-cat cat-${esc(item.category)}">${esc(item.category_label)}</span>
                      <span class="badge-country">${flag} ${esc(item.country_name || '')}</span>
                    </div>
                  </div>`
            }
            <div class="card-body">
              <div class="card-pub-row">
                <span class="publisher-tag">${esc(item.publisher_name)}</span>
                <span>${formatRelativeTime(item.published_at)}</span>
              </div>
              <h3 class="card-title">${esc(item.title)}</h3>
              <p class="card-summary">${esc(item.summary || '點擊閱讀完整動漫遊戲快訊與圖片...')}</p>
              <div class="card-footer">
                <span class="full-tag ready">${badgeText}</span>
                <span>閱讀全文 →</span>
              </div>
            </div>
          </article>`;
      })
      .join('');

    // Render ACG pagination
    const totalPages = data.totalPages || 0;
    if (totalPages <= 1) {
      els.acgPaginationBar.innerHTML = '';
    } else {
      const cur = data.page;
      const btns = [];
      btns.push(`<button class="page-btn" data-acg-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''}>← 上一頁</button>`);
      const start = Math.max(1, cur - 2);
      const end = Math.min(totalPages, cur + 2);
      for (let p = start; p <= end; p++) {
        btns.push(`<button class="page-btn ${p === cur ? 'active' : ''}" data-acg-page="${p}">${p}</button>`);
      }
      btns.push(`<button class="page-btn" data-acg-page="${cur + 1}" ${cur >= totalPages ? 'disabled' : ''}>下一頁 →</button>`);
      els.acgPaginationBar.innerHTML = btns.join('');
    }

    schedulePrefetchVisible(items);
  }

  function renderAcgAll() {
    renderAcgOfficialSocialWall();
    renderAcgTrending();
    renderAcgFilters();
    fetchAcgArticles();
  }

  function resetAcgFilters() {
    acgState.category = 'all';
    acgState.region = 'all';
    acgState.publisher = 'all';
    acgState.q = '';
    acgState.page = 1;
    if (state.appMode === 'acg' && els.searchInput) {
      els.searchInput.value = '';
      els.clearSearchBtn.classList.add('hidden');
    }
    renderAcgFilters();
    fetchAcgArticles();
  }

  if (els.acgSortSelect) {
    els.acgSortSelect.addEventListener('change', () => {
      acgState.sort = els.acgSortSelect.value;
      acgState.page = 1;
      fetchAcgArticles();
    });
  }
  if (els.acgResetFiltersBtn) els.acgResetFiltersBtn.addEventListener('click', resetAcgFilters);
  if (els.acgEmptyResetBtn) els.acgEmptyResetBtn.addEventListener('click', resetAcgFilters);

  document.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-app-mode]');
    if (modeBtn) {
      switchAppMode(modeBtn.dataset.appMode);
      return;
    }
    const agencyBtn = e.target.closest('[data-vtuber-agency]');
    if (agencyBtn) {
      const id = agencyBtn.dataset.vtuberAgency;
      acgState.activeAgencyId = acgState.activeAgencyId === id ? null : id;
      renderAcgOfficialSocialWall();
      return;
    }
    const acgCat = e.target.closest('[data-acg-category]');
    if (acgCat) {
      acgState.category = acgCat.dataset.acgCategory;
      acgState.page = 1;
      renderAcgFilters();
      fetchAcgArticles();
      return;
    }
    const acgReg = e.target.closest('[data-acg-region]');
    if (acgReg) {
      acgState.region = acgReg.dataset.acgRegion;
      acgState.publisher = 'all';
      acgState.page = 1;
      renderAcgFilters();
      fetchAcgArticles();
      return;
    }
    const acgPub = e.target.closest('[data-acg-publisher]');
    if (acgPub) {
      acgState.publisher = acgPub.dataset.acgPublisher;
      acgState.page = 1;
      renderAcgFilters();
      fetchAcgArticles();
      return;
    }
    const acgTopic = e.target.closest('[data-acg-topic]');
    if (acgTopic) {
      const kw = acgTopic.dataset.acgTopic;
      acgState.category = 'all';
      acgState.region = 'all';
      acgState.publisher = 'all';
      acgState.q = kw;
      acgState.page = 1;
      if (els.searchInput) {
        els.searchInput.value = kw;
        els.clearSearchBtn.classList.remove('hidden');
      }
      renderAcgFilters();
      fetchAcgArticles();
      if (els.acgFeedSection) els.acgFeedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const acgRem = e.target.closest('[data-acg-remove-filter]');
    if (acgRem) {
      const k = acgRem.dataset.acgRemoveFilter;
      if (k === 'q') {
        acgState.q = '';
        if (els.searchInput) {
          els.searchInput.value = '';
          els.clearSearchBtn.classList.add('hidden');
        }
      } else {
        acgState[k] = 'all';
      }
      acgState.page = 1;
      renderAcgFilters();
      fetchAcgArticles();
      return;
    }
    const acgPage = e.target.closest('[data-acg-page]');
    if (acgPage && !acgPage.disabled) {
      acgState.page = Number(acgPage.dataset.acgPage);
      fetchAcgArticles();
      if (els.acgFeedSection) els.acgFeedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
  });

  // ==================== BOOTSTRAP ====================
  async function init() {
    initTheme();
    initTrendingCollapseState();

    const startInAcg = location.hash === '#acg';
    const savedCountry = localStorage.getItem(DEFAULT_COUNTRY_KEY);
    const skipWelcome = localStorage.getItem(SKIP_WELCOME_KEY) === '1';

    if (savedCountry) {
      applyDefaultCountrySelection(savedCountry);
    }

    // Pop up the country picker IMMEDIATELY at 0ms unless opening directly into #acg mode
    if (!startInAcg && !(savedCountry && skipWelcome)) {
      openCountryWelcomeModal();
    }

    if (startInAcg) {
      switchAppMode('acg');
    }

    // 0ms ZERO-REQUEST BOOT from inline payload embedded directly inside index.html!
    const inlineBoot = IS_STATIC && window.__NEWS_HUB_BOOT__;
    if (inlineBoot && inlineBoot.meta && Array.isArray(inlineBoot.initialArticles)) {
      applyStaticMetaAndArticles(inlineBoot.meta, inlineBoot.initialArticles, false);
      if (inlineBoot.inlineHot) {
        hydrateChunkIntoCache(inlineBoot.inlineHot);
      }
      if (inlineBoot.trending) {
        renderTrendingPanel('domestic', inlineBoot.trending.domestic, els.domesticHotTopics, els.domesticTrendingList);
        renderTrendingPanel('international', inlineBoot.trending.international, els.intlHotTopics, els.intlTrendingList);
        if (inlineBoot.trending.updatedAt) {
          els.trendingUpdatedText.textContent = `跨媒體重要話題分析 · 更新於 ${new Date(inlineBoot.trending.updatedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}`;
        }
      }
      if (els.countryWelcomeModal && !els.countryWelcomeModal.classList.contains('hidden')) {
        renderWelcomeCountryGrid();
      }
      renderFilters();
      fetchArticles();

      // Silently hydrate remaining full index & hot chunk in the background (user already sees full page at 0ms!)
      const bVer = inlineBoot.meta?.generatedAt || '';
      const bQs = bVer ? `?v=${bVer}` : '';
      loadChunk('hot', false);
      fullArticlesPromise = fastFetchJson(`./data/articles.json${bQs}`, 15000, 1)
        .then((fullArticles) => {
          if (!Array.isArray(fullArticles) || !fullArticles.length) return;
          applyStaticMetaAndArticles(state.meta || inlineBoot.meta, fullArticles, true);
          for (const [id, cached] of articleCache.entries()) {
            const m = state.staticArticlesById.get(id);
            if (m) articleCache.set(id, { ...m, ...cached, title: m.title, url: m.url });
          }
          fetchArticles();
        })
        .catch(() => {});

      setInterval(updateCountdownText, 1000);
      setInterval(pollStatus, 30000);
      return;
    }

    // Fallback for local Express server mode
    await Promise.all([fetchMeta(), fetchTrending()]);

    if (els.countryWelcomeModal && !els.countryWelcomeModal.classList.contains('hidden')) {
      renderWelcomeCountryGrid();
    }

    renderFilters();
    await fetchArticles();

    setInterval(updateCountdownText, 1000);
    setInterval(pollStatus, IS_STATIC ? 30000 : 6000);
  }

  init();
})();
