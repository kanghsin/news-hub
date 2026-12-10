/**
 * News sources, countries, regions, categories, and domestic publishers catalog.
 */

const CATEGORIES = [
  { id: 'all', label: '全部類別', icon: '📰' },
  { id: 'politics', label: '政治', icon: '🏛️' },
  { id: 'stock', label: '股市', icon: '📈' },
  { id: 'law', label: '法條', icon: '⚖️' },
  { id: 'life', label: '生活', icon: '🌿' },
  { id: 'tech', label: '科技', icon: '💻' },
  { id: 'society', label: '社會', icon: '🚨' },
  { id: 'world', label: '國際', icon: '🌐' },
];

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

const COUNTRIES = [
  { code: 'TW', name: '台灣', flag: '🇹🇼', region: '台灣', scope: 'domestic' },
  { code: 'US', name: '美國', flag: '🇺🇸', region: '北美', scope: 'international' },
  { code: 'JP', name: '日本', flag: '🇯🇵', region: '亞洲', scope: 'international' },
  { code: 'UK', name: '英國', flag: '🇬🇧', region: '歐洲', scope: 'international' },
  { code: 'DE', name: '德國', flag: '🇩🇪', region: '歐洲', scope: 'international' },
  { code: 'FR', name: '法國', flag: '🇫🇷', region: '歐洲', scope: 'international' },
  { code: 'KR', name: '韓國', flag: '🇰🇷', region: '亞洲', scope: 'international' },
  { code: 'SG', name: '新加坡', flag: '🇸🇬', region: '亞洲', scope: 'international' },
  { code: 'AU', name: '澳洲', flag: '🇦🇺', region: '大洋洲', scope: 'international' },
  { code: 'INTL', name: '全球綜合', flag: '🌍', region: '全球', scope: 'international' },
];

const COUNTRY_MAP = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));

const DOMESTIC_PUBLISHERS = [
  { id: 'cna', name: '中央社 CNA', shortName: '中央社', color: '#1d4ed8' },
  { id: 'ltn', name: '自由時報 LTN', shortName: '自由時報', color: '#047857' },
  { id: 'pts', name: '公視新聞 PTS', shortName: '公視新聞', color: '#0369a1' },
  { id: 'newtalk', name: 'Newtalk 新頭殼', shortName: '新頭殼', color: '#b91c1c' },
  { id: 'ettoday', name: 'ETtoday 新聞雲', shortName: 'ETtoday', color: '#c2410c' },
  { id: 'thenewslens', name: '關鍵評論網 TNL', shortName: '關鍵評論網', color: '#4338ca' },
  { id: 'technews', name: '科技新報 TechNews', shortName: '科技新報', color: '#0f766e' },
  { id: 'twreporter', name: '報導者 The Reporter', shortName: '報導者', color: '#374151' },
];

const FEEDS = [
  // ======================== 國內新聞 (台灣) ========================
  // 中央社 CNA
  {
    id: 'cna-politics',
    url: 'https://feeds.feedburner.com/rsscna/politics',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'cna',
    publisherName: '中央社 CNA',
    defaultCategory: 'politics',
    limit: 18,
  },
  {
    id: 'cna-finance',
    url: 'https://feeds.feedburner.com/rsscna/finance',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'cna',
    publisherName: '中央社 CNA',
    defaultCategory: 'stock',
    limit: 18,
  },
  {
    id: 'cna-life',
    url: 'https://feeds.feedburner.com/rsscna/lifehealth',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'cna',
    publisherName: '中央社 CNA',
    defaultCategory: 'life',
    limit: 18,
  },
  {
    id: 'cna-social',
    url: 'https://feeds.feedburner.com/rsscna/social',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'cna',
    publisherName: '中央社 CNA',
    defaultCategory: 'society',
    limit: 18,
  },
  {
    id: 'cna-tech',
    url: 'https://feeds.feedburner.com/rsscna/technology',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'cna',
    publisherName: '中央社 CNA',
    defaultCategory: 'tech',
    limit: 15,
  },

  // 自由時報 LTN
  {
    id: 'ltn-politics',
    url: 'https://news.ltn.com.tw/rss/politics.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ltn',
    publisherName: '自由時報 LTN',
    defaultCategory: 'politics',
    limit: 18,
  },
  {
    id: 'ltn-life',
    url: 'https://news.ltn.com.tw/rss/life.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ltn',
    publisherName: '自由時報 LTN',
    defaultCategory: 'life',
    limit: 18,
  },
  {
    id: 'ltn-business',
    url: 'https://news.ltn.com.tw/rss/business.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ltn',
    publisherName: '自由時報 LTN',
    defaultCategory: 'stock',
    limit: 18,
  },
  {
    id: 'ltn-society',
    url: 'https://news.ltn.com.tw/rss/society.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ltn',
    publisherName: '自由時報 LTN',
    defaultCategory: 'society',
    limit: 18,
  },

  // 公視新聞 PTS
  {
    id: 'pts-all',
    url: 'https://news.pts.org.tw/xml/newsfeed.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'pts',
    publisherName: '公視新聞 PTS',
    defaultCategory: 'politics',
    limit: 25,
  },

  // Newtalk 新頭殼
  {
    id: 'newtalk-all',
    url: 'https://newtalk.tw/rss/all',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'newtalk',
    publisherName: 'Newtalk 新頭殼',
    defaultCategory: 'politics',
    limit: 30,
  },

  // ETtoday 新聞雲
  {
    id: 'ettoday-news',
    url: 'https://feeds.feedburner.com/ettoday/news',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ettoday',
    publisherName: 'ETtoday 新聞雲',
    defaultCategory: 'life',
    limit: 20,
  },
  {
    id: 'ettoday-finance',
    url: 'https://feeds.feedburner.com/ettoday/finance',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'ettoday',
    publisherName: 'ETtoday 新聞雲',
    defaultCategory: 'stock',
    limit: 18,
  },

  // 關鍵評論網 The News Lens
  {
    id: 'thenewslens-all',
    url: 'https://feeds.feedburner.com/TheNewsLens',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'thenewslens',
    publisherName: '關鍵評論網 TNL',
    defaultCategory: 'politics',
    limit: 18,
  },

  // 科技新報 TechNews
  {
    id: 'technews-all',
    url: 'https://technews.tw/feed/',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'technews',
    publisherName: '科技新報 TechNews',
    defaultCategory: 'tech',
    limit: 16,
  },

  // 報導者 The Reporter
  {
    id: 'twreporter-all',
    url: 'https://www.twreporter.org/a/rss2.xml',
    scope: 'domestic',
    countryCode: 'TW',
    publisherId: 'twreporter',
    publisherName: '報導者 The Reporter',
    defaultCategory: 'law',
    limit: 14,
  },

  // ======================== 國外新聞 (依國家分類) ========================
  // 美國 (US)
  {
    id: 'npr-us',
    url: 'https://feeds.npr.org/1001/rss.xml',
    scope: 'international',
    countryCode: 'US',
    publisherId: 'npr',
    publisherName: 'NPR News',
    defaultCategory: 'politics',
    limit: 18,
  },
  {
    id: 'cnbc-markets',
    url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664',
    scope: 'international',
    countryCode: 'US',
    publisherId: 'cnbc',
    publisherName: 'CNBC Finance',
    defaultCategory: 'stock',
    limit: 18,
  },
  {
    id: 'techcrunch-us',
    url: 'https://techcrunch.com/feed/',
    scope: 'international',
    countryCode: 'US',
    publisherId: 'techcrunch',
    publisherName: 'TechCrunch',
    defaultCategory: 'tech',
    limit: 15,
  },
  {
    id: 'bbc-us',
    url: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml',
    scope: 'international',
    countryCode: 'US',
    publisherId: 'bbc',
    publisherName: 'BBC News',
    defaultCategory: 'world',
    limit: 15,
  },

  // 日本 (JP)
  {
    id: 'nippon-jp',
    url: 'https://www.nippon.com/hk/feed/',
    scope: 'international',
    countryCode: 'JP',
    publisherId: 'nippon',
    publisherName: 'Nippon.com 日本網',
    defaultCategory: 'life',
    limit: 18,
  },
  {
    id: 'japantimes-jp',
    url: 'https://www.japantimes.co.jp/feed/',
    scope: 'international',
    countryCode: 'JP',
    publisherId: 'japantimes',
    publisherName: 'The Japan Times',
    defaultCategory: 'world',
    limit: 18,
  },
  {
    id: 'mainichi-jp',
    url: 'https://mainichi.jp/rss/etc/english_latest.rss',
    scope: 'international',
    countryCode: 'JP',
    publisherId: 'mainichi',
    publisherName: '每日新聞 Mainichi',
    defaultCategory: 'world',
    limit: 16,
  },

  // 英國 (UK)
  {
    id: 'bbc-uk',
    url: 'https://feeds.bbci.co.uk/news/uk/rss.xml',
    scope: 'international',
    countryCode: 'UK',
    publisherId: 'bbc',
    publisherName: 'BBC News',
    defaultCategory: 'politics',
    limit: 16,
  },
  {
    id: 'bbc-business',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    scope: 'international',
    countryCode: 'UK',
    publisherId: 'bbc',
    publisherName: 'BBC Business',
    defaultCategory: 'stock',
    limit: 16,
  },
  {
    id: 'guardian-uk',
    url: 'https://www.theguardian.com/uk-news/rss',
    scope: 'international',
    countryCode: 'UK',
    publisherId: 'guardian',
    publisherName: 'The Guardian',
    defaultCategory: 'world',
    limit: 15,
  },

  // 德國 (DE)
  {
    id: 'dw-zh',
    url: 'https://rss.dw.com/xml/rss-chi-all',
    scope: 'international',
    countryCode: 'DE',
    publisherId: 'dw',
    publisherName: 'DW 德國之聲',
    defaultCategory: 'world',
    limit: 18,
  },
  {
    id: 'dw-en',
    url: 'https://rss.dw.com/xml/rss-en-all',
    scope: 'international',
    countryCode: 'DE',
    publisherId: 'dw',
    publisherName: 'DW News',
    defaultCategory: 'world',
    limit: 14,
  },

  // 法國 (FR)
  {
    id: 'france24-en',
    url: 'https://www.france24.com/en/rss',
    scope: 'international',
    countryCode: 'FR',
    publisherId: 'france24',
    publisherName: 'France 24',
    defaultCategory: 'world',
    limit: 16,
  },

  // 韓國 (KR)
  {
    id: 'yonhap-zh',
    url: 'https://cb.yna.co.kr/RSS/news.xml',
    scope: 'international',
    countryCode: 'KR',
    publisherId: 'yonhap',
    publisherName: '韓聯社 Yonhap',
    defaultCategory: 'world',
    limit: 16,
  },
  {
    id: 'yonhap-en',
    url: 'https://en.yna.co.kr/RSS/news.xml',
    scope: 'international',
    countryCode: 'KR',
    publisherId: 'yonhap',
    publisherName: 'Yonhap News',
    defaultCategory: 'world',
    limit: 14,
  },

  // 新加坡 (SG)
  {
    id: 'cna-sg',
    url: 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml',
    scope: 'international',
    countryCode: 'SG',
    publisherId: 'cna_sg',
    publisherName: 'CNA 亞洲新聞台',
    defaultCategory: 'world',
    limit: 16,
  },

  // 澳洲 (AU)
  {
    id: 'abc-au',
    url: 'https://www.abc.net.au/news/feed/2942460/rss.xml',
    scope: 'international',
    countryCode: 'AU',
    publisherId: 'abc_au',
    publisherName: 'ABC News Australia',
    defaultCategory: 'world',
    limit: 16,
  },

  // 全球綜合 (INTL)
  {
    id: 'bbc-trad',
    url: 'https://feeds.bbci.co.uk/zhongwen/trad/rss.xml',
    scope: 'international',
    countryCode: 'INTL',
    publisherId: 'bbc_zh',
    publisherName: 'BBC 中文',
    defaultCategory: 'world',
    limit: 20,
  },
  {
    id: 'cna-intworld',
    url: 'https://feeds.feedburner.com/rsscna/intworld',
    scope: 'international',
    countryCode: 'INTL',
    publisherId: 'cna_intl',
    publisherName: '中央社國際',
    defaultCategory: 'world',
    limit: 20,
  },
  {
    id: 'bbc-world',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    scope: 'international',
    countryCode: 'INTL',
    publisherId: 'bbc',
    publisherName: 'BBC World',
    defaultCategory: 'world',
    limit: 16,
  },
];

module.exports = {
  CATEGORIES,
  CATEGORY_MAP,
  COUNTRIES,
  COUNTRY_MAP,
  DOMESTIC_PUBLISHERS,
  FEEDS,
};
