const { CATEGORY_MAP } = require('../config/sources');

/**
 * Rule-based news category classifier (Traditional Chinese + English)
 * Supports: politics (政治), stock (股市), law (法條), life (生活), tech (科技), society (社會), world (國際)
 */
const CATEGORY_RULES = [
  {
    id: 'law',
    weight: 1.35, // Give law slight priority when explicit statutory/judicial terms appear
    keywords: [
      '法條', '修法', '三讀', '立法院三讀', '修正案', '條例', '刑法', '民法', '憲法', '釋憲',
      '憲法法庭', '大法官', '司法院', '法務部', '最高法院', '高等法院', '地方法院', '法院判',
      '違憲', '合憲', '判決', '定讞', '起訴', '羈押', '裁定', '聲押', '行政法', '勞基法',
      '個資法', '選罷法', '國會職權', '財劃法', '貪污治罪', '著作權法', '專利法', '洗錢防制',
      '強制執行', '國家賠償', '法制', '法律', '法案', '檢察官', '地檢署', '特偵', '抗告', '上訴',
      '裁判', '最高裁', '地裁', '起訴', '違法', '改正法', '法案', '条例', '判決', '訴訟',
      'legislation', 'statute', 'supreme court', 'ruling', 'lawsuit', 'indictment', 'verdict',
      'constitutional', 'judiciary', 'legal', 'court rules', 'prosecutor', 'bill passed',
    ],
  },
  {
    id: 'stock',
    weight: 1.25,
    keywords: [
      '台股', '美股', '股市', '加權指數', '大盤', '漲停', '跌停', '外資', '投信', '自營商',
      '三大法人', '台積電', '聯發科', '鴻海', 'ETF', '除息', '配息', '股利', '股價', '市值',
      '財報', '營收', 'EPS', '法說會', '道瓊', '那斯達克', '標普', '費半', '聯準會', 'Fed',
      '降息', '升息', '利率', '央行', '匯率', '台幣', '美元', '通膨', 'CPI', 'GDP', '債市',
      '公債', '期貨', '權證', 'IPO', '併購', '景氣', '經濟', '出口', '關稅', '股民',
      '日経平均', '株価', '株式', '日銀', '利上げ', '利下げ', '円安', '円高', '決算', '業績', '経済', '物価', 'FRB',
      'stock', 'stocks', 'shares', 'nasdaq', 'dow jones', 's&p 500', 'wall street', 'fed ',
      'federal reserve', 'inflation', 'earnings', 'market', 'markets', 'investor', 'trading',
      'dividend', 'interest rate', 'tariff', 'economy', 'recession', 'bitcoin', 'crypto',
    ],
  },
  {
    id: 'politics',
    weight: 1.15,
    keywords: [
      '總統', '副總統', '行政院', '立法院', '監察院', '考試院', '閣揆', '部長', '立委', '議員',
      '市長', '縣長', '國民黨', '民進黨', '民眾黨', '藍營', '綠營', '白營', '朝野', '黨團',
      '總質詢', '預算案', '覆議', '罷免', '選舉', '大選', '民調', '外交', '國防', '兩岸',
      '共機', '軍演', '白宮', '國會', '參議院', '眾議院', '首相', '總理', '內閣', '執政黨',
      '在野黨', '施政', '政見', '川普', '拜登', '賴清德', '卓榮泰', '韓國瑜', '柯文哲',
      '自民党', '立憲', '維新', '公明党', '国会', '衆院', '参院', '政権', '選挙', '知事', '与党', '野党', '安保', '防衛',
      'president', 'parliament', 'congress', 'senate', 'white house', 'election', 'minister',
      'government', 'policy', 'diplomat', 'campaign', 'coalition', 'prime minister', 'vote',
      'trump', 'biden', 'democrat', 'republican', 'geopolitics',
    ],
  },
  {
    id: 'tech',
    weight: 1.15,
    keywords: [
      'AI', '人工智慧', '生成式', 'ChatGPT', 'OpenAI', 'Gemini', 'Claude', '輝達', 'NVIDIA',
      '晶片', '半導體', '晶圓', '先進製程', '蘋果', 'iPhone', 'Google', '微軟', 'Meta', '特斯拉',
      'Tesla', '電動車', '資安', '駭客', '雲端', '5G', '6G', '衛星', '太空', '機器人', '軟體',
      'App', '科技', '新創', '量子', '資料中心', '伺服器', '顯卡', 'GPU',
      '半導体', '生成AI', '宇宙', 'ロケット', 'サイバー', 'デジタル', 'スマホ',
      'artificial intelligence', 'semiconductor', 'chip', 'apple', 'microsoft', 'google',
      'cybersecurity', 'hacker', 'startup', 'software', 'robotics', 'quantum', 'space', 'tech',
    ],
  },
  {
    id: 'weather',
    weight: 1.45, // Prioritize explicit weather/climate/earthquake reports into 氣象
    keywords: [
      '氣象', '氣象署', '氣象局', '天氣', '颱風', '強颱', '中颱', '輕颱', '豪雨', '大雨特報',
      '豪雨特報', '寒流', '強烈大陸冷氣團', '冷氣團', '東北季風', '鋒面', '降雨', '雷雨',
      '高溫特報', '低溫特報', '氣溫', '體感溫度', '下雪', '降雪', '梅雨', '西南氣流', '焚風',
      '濃霧', '空品', '空氣品質', 'PM2.5', '紫外線', '熱浪', '乾旱', '水庫', '停班停課',
      '地震', '強震', '有感地震', '餘震', '海嘯', '氣象預報', '一週天氣', '明日天氣',
      '気象庁', '天気', '台風', '大雨', '猛暑', '寒波', '大雪', '地震', '津波', '警報',
      'weather', 'forecast', 'typhoon', 'hurricane', 'tornado', 'cyclone', 'blizzard',
      'heatwave', 'heat wave', 'rainfall', 'flooding', 'flood', 'drought', 'earthquake',
      'tsunami', 'winter storm', 'snowstorm', 'cold snap', 'meteorologist', 'climate',
    ],
  },
  {
    id: 'life',
    weight: 1.12,
    keywords: [
      '生活', '美食', '餐廳', '旅遊',
      '觀光', '出國', '機票', '飯店', '健康', '醫療', '醫院', '醫師', '疾病', '疫苗', '流感',
      '病毒', '疾管署', '癌症', '養生', '飲食', '營養', '睡眠', '交通', '台鐵', '高鐵', '捷運',
      '國道', '塞車', '航班', '房價', '租屋', '電價', '水費', '優惠', '折扣', '超商', '咖啡',
      '寵物', '毛孩', '動物園', '拉麵', '學校', '教育', '大考', '藝文', '展覽', '演唱會',
      '電影', '戲劇', '影劇', '藝人', '歌手', '棒球', '中職', 'MLB', 'NBA', '奧運', '羽球',
      '観光', '旅行', 'グルメ', '医療', '健康', '感染', 'ワクチン',
      '鉄道', '新幹線', '列車', '文化', '映画', '音楽', 'スポーツ', '野球', '駅伝', 'サッカー', '五輪',
      'health', 'medical', 'travel', 'food', 'education', 'culture',
      'sports', 'lifestyle', 'festival', 'tourism', 'flight', 'diet', 'hospital', 'arts', 'movie', 'music', 'wellness',
    ],
  },
  {
    id: 'society',
    weight: 1.0,
    keywords: [
      '警方', '警察', '員警', '派出所', '分局', '火警', '火災', '車禍', '事故', '酒駕', '墜樓',
      '溺水', '搜救', '消防', '詐騙', '車手', '假投資', '毒品', '槍擊', '命案', '竊盜', '搶劫',
      '家暴', '性騷', '霸凌', '失蹤', '走私', '工安', '停電', '停水', '坍方', '土石流',
      'police', 'crime', 'arrest', 'fire', 'accident', 'crash', 'fraud', 'scam', 'shooting',
      'rescue', 'emergency', 'investigation', 'suspect', 'victim',
    ],
  },
  {
    id: 'world',
    weight: 0.9,
    keywords: [
      '國際', '全球', '聯合國', '歐盟', '北約', 'G7', 'G20', '俄烏', '烏克蘭', '俄羅斯',
      '中東', '以色列', '加薩', '伊朗', '北韓', '南韓', '日本', '中國', '印度', '歐洲',
      '戰爭', '停火', '制裁', '難民', '峰會', '條約',
      'united nations', 'nato', 'european union', 'ukraine', 'russia', 'israel', 'gaza',
      'china', 'japan', 'korea', 'war', 'ceasefire', 'sanctions', 'summit', 'global',
    ],
  },
];

function classifyArticle({ title = '', summary = '', contentText = '', defaultCategory = 'world', scope = 'domestic' }) {
  const titleLower = title.toLowerCase();
  const bodyLower = `${summary} ${contentText.slice(0, 1200)}`.toLowerCase();

  const scores = {};
  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      const k = kw.toLowerCase();
      if (titleLower.includes(k)) {
        score += 3.0 * rule.weight;
      } else if (bodyLower.includes(k)) {
        score += 1.0 * rule.weight;
      }
    }
    scores[rule.id] = score;
  }

  // Feed default category baseline boost so well-categorized feeds stay accurate unless overridden strongly
  if (defaultCategory && scores[defaultCategory] !== undefined) {
    scores[defaultCategory] += 2.2;
  }

  let bestCat = defaultCategory || (scope === 'international' ? 'world' : 'life');
  let bestScore = scores[bestCat] || 0;

  for (const [catId, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestCat = catId;
    }
  }

  const meta = CATEGORY_MAP[bestCat] || CATEGORY_MAP.world;
  return {
    category: meta.id,
    categoryLabel: meta.label,
  };
}

/**
 * Extract salient topic keywords from title + summary for trending topic clustering.
 */
const STOPWORDS = new Set([
  '新聞', '報導', '記者', '表示', '指出', '今日', '今天', '最新', '快訊', '曝光', '回應', '強調',
  '認為', '可能', '已經', '目前', '持續', '進行', '完成', '公布', '宣布', '台灣', '國內', '國際',
  '時間', '上午', '下午', '晚間', '今年', '去年', '明年', '這個', '這些', '我們', '他們', '自己',
  '因為', '所以', '但是', '如果', '如何', '什麼', '為什麼', '一次', '一起', '以及', '相關', '中心',
  '單位', '人員', '民眾', '網友', '專家', '畫面', '照片', '影片', '引發', '關注', '討論', '熱議',
  '億元', '萬元', '千元', '日前', '月底', '年底', '今年底', '明年起', '預計', '超過', '突破', '成為',
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our',
  'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'way',
  'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'may', 'off', 'set', 'top',
  'big', 'why', 'yet', 'via', 'per', 'due', 'own', 'any', 'few', 'got', 'run', 'end', 'far', 'low',
  'news', 'says', 'said', 'will', 'with', 'from', 'that', 'this', 'have', 'been', 'were', 'they',
  'their', 'about', 'after', 'over', 'into', 'more', 'than', 'when', 'what', 'where', 'which',
  'could', 'would', 'should', 'first', 'world', 'state', 'years', 'year', 'month', 'week', 'today',
  'live', 'update', 'updates', 'watch', 'video', 'report', 'reports', 'amid', 'back', 'just', 'like',
  'also', 'some', 'such', 'only', 'then', 'them', 'very', 'much', 'most', 'make', 'made', 'take',
  'time', 'still', 'down', 'even', 'here', 'there', 'being', 'while', 'since', 'under', 'against',
  'between', 'through', 'before', 'during', 'without', 'within', 'around', 'among', 'calls', 'plans',
  'faces', 'seeks', 'shows', 'finds', 'tells', 'wants', 'needs', 'keeps', 'makes', 'takes', 'gives',
  'high', 'next', 'last', 'best', 'good', 'long', 'part', 'many', 'well', 'both', 'each', 'other',
]);

function extractKeywords(title = '', summary = '') {
  const text = `${title} ${title} ${summary.slice(0, 200)}`;
  const found = new Map();

  // 1. Extract CJK phrases (2-4 chars) focusing on common news topic terms + proper segments
  const cjkSegments = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const seg of cjkSegments) {
    if (seg.length <= 4) {
      if (!STOPWORDS.has(seg)) {
        found.set(seg, (found.get(seg) || 0) + 2);
      }
    } else {
      // Extract 2-char and 3-char sliding ngrams from longer Chinese segments in title only
      const len = Math.min(seg.length, 16);
      for (let i = 0; i <= len - 2; i++) {
        const bg = seg.slice(i, i + 2);
        if (!STOPWORDS.has(bg)) {
          found.set(bg, (found.get(bg) || 0) + 1);
        }
        if (i <= len - 3) {
          const tg = seg.slice(i, i + 3);
          if (!STOPWORDS.has(tg)) {
            found.set(tg, (found.get(tg) || 0) + 1.2);
          }
        }
      }
    }
  }

  // 2. Extract English/alphanumeric entities & words (length >= 3 or known acronyms like AI, US, EU, UK)
  const enWords = text.match(/\b[A-Za-z][A-Za-z0-9'-]{1,}\b/g) || [];
  for (const w of enWords) {
    const lw = w.toLowerCase();
    if (w.length < 3 && !['AI', 'US', 'UK', 'EU', 'UN', 'G7'].includes(w)) continue;
    if (STOPWORDS.has(lw)) continue;
    const key = /^[A-Z0-9]{2,6}$/.test(w) ? w : lw;
    found.set(key, (found.get(key) || 0) + 2);
  }

  return [...found.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k]) => k);
}

module.exports = {
  classifyArticle,
  extractKeywords,
};
