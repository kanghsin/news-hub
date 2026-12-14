/**
 * Dedicated ACG (Anime, Manga, Games, VTuber, Otaku Culture & Official Social) catalog.
 * Completely isolated from general news via scope = 'acg'.
 */

const ACG_CATEGORIES = [
  { id: 'all', label: '全部動漫遊戲', icon: '🎮' },
  { id: 'game', label: '遊戲電玩', icon: '🕹️' },
  { id: 'anime', label: '動畫新番', icon: '📺' },
  { id: 'manga', label: '漫畫輕小說', icon: '📚' },
  { id: 'vtuber', label: 'VTuber', icon: '🎤' },
  { id: 'acg_culture', label: '二次元／周邊', icon: '✨' },
  { id: 'social', label: '官方社群快訊', icon: '🐦' },
];

const ACG_CATEGORY_MAP = Object.fromEntries(ACG_CATEGORIES.map((c) => [c.id, c]));

const ACG_REGIONS = [
  { code: 'all', name: '全部地區', flag: '🌐' },
  { code: 'TW', name: '台灣／中文', flag: '🇹🇼' },
  { code: 'JP', name: '日本官方', flag: '🇯🇵' },
  { code: 'GLOBAL', name: '歐美／國際', flag: '🌍' },
];

const ACG_PUBLISHERS = [
  // Taiwan / Traditional Chinese ACG Media
  { id: 'gnn', name: '巴哈姆特 GNN', countryCode: 'TW', color: '#0ea5e9' },
  { id: 'qooapp', name: 'QooApp 動漫遊戲', countryCode: 'TW', color: '#2563eb' },
  { id: 'ettoday_game', name: 'ETtoday 遊戲雲', countryCode: 'TW', color: '#ea580c' },
  { id: 'gamme', name: '宅宅新聞 Gamme', countryCode: 'TW', color: '#db2777' },
  // Japan Official ACG / VTuber / Gaming Media
  { id: 'automaton', name: 'AUTOMATON JP', countryCode: 'JP', color: '#dc2626' },
  { id: 'animeanime', name: 'アニメ！アニメ！', countryCode: 'JP', color: '#e11d48' },
  { id: '4gamer', name: '4Gamer.net', countryCode: 'JP', color: '#1d4ed8' },
  { id: 'panora', name: 'PANORA (VTuber)', countryCode: 'JP', color: '#7c3aed' },
  { id: 'mogulive', name: 'MoguLive (VTuber)', countryCode: 'JP', color: '#6d28d9' },
  { id: 'hololive', name: 'Hololive 官方公告', countryCode: 'JP', color: '#06b6d4' },
  // Global / English ACG & Gaming
  { id: 'ann', name: 'Anime News Network', countryCode: 'GLOBAL', color: '#0284c7' },
  { id: 'siliconera', name: 'Siliconera', countryCode: 'GLOBAL', color: '#4f46e5' },
  // Official Social / Channel Live Feeds (Bluesky RSS & Official YouTube Atom)
  { id: 'yt_milpro', name: 'ミリプロ 官方頻道', countryCode: 'JP', color: '#ec4899', isSocial: true, platform: 'youtube' },
  { id: 'yt_hololive', name: 'Hololive 官方頻道', countryCode: 'JP', color: '#ef4444', isSocial: true, platform: 'youtube' },
  { id: 'yt_nintendo', name: 'Nintendo 官方頻道', countryCode: 'JP', color: '#e11d48', isSocial: true, platform: 'youtube' },
  { id: 'bsky_automaton', name: 'AUTOMATON 官帳', countryCode: 'JP', color: '#0284c7', isSocial: true, platform: 'bluesky' },
  { id: 'bsky_gematsu', name: 'Gematsu 官帳', countryCode: 'GLOBAL', color: '#0284c7', isSocial: true, platform: 'bluesky' },
  { id: 'bsky_ann', name: 'ANN 動漫官帳', countryCode: 'GLOBAL', color: '#0284c7', isSocial: true, platform: 'bluesky' },
  { id: 'bsky_wario64', name: 'Wario64 遊戲快訊', countryCode: 'GLOBAL', color: '#0284c7', isSocial: true, platform: 'bluesky' },
  { id: 'bsky_ign', name: 'IGN 官方動態', countryCode: 'GLOBAL', color: '#0284c7', isSocial: true, platform: 'bluesky' },
];

const ACG_FEEDS = [
  // ==================== 台灣／繁體中文 ACG ====================
  {
    id: 'acg-gnn-all',
    url: 'https://gnn.gamer.com.tw/rss.xml',
    scope: 'acg',
    countryCode: 'TW',
    countryName: '台灣／中文',
    region: '台灣／中文',
    publisherId: 'gnn',
    publisherName: '巴哈姆特 GNN',
    defaultCategory: 'game',
    limit: 60,
  },
  {
    id: 'acg-qooapp',
    url: 'https://news.qoo-app.com/feed',
    scope: 'acg',
    countryCode: 'TW',
    countryName: '台灣／中文',
    region: '台灣／中文',
    publisherId: 'qooapp',
    publisherName: 'QooApp 動漫遊戲',
    defaultCategory: 'anime',
    limit: 40,
  },
  {
    id: 'acg-ettoday-game',
    url: 'https://feeds.feedburner.com/ettoday/game',
    scope: 'acg',
    countryCode: 'TW',
    countryName: '台灣／中文',
    region: '台灣／中文',
    publisherId: 'ettoday_game',
    publisherName: 'ETtoday 遊戲雲',
    defaultCategory: 'game',
    limit: 50,
  },
  {
    id: 'acg-gamme',
    url: 'https://news.gamme.com.tw/feed',
    scope: 'acg',
    countryCode: 'TW',
    countryName: '台灣／中文',
    region: '台灣／中文',
    publisherId: 'gamme',
    publisherName: '宅宅新聞 Gamme',
    defaultCategory: 'acg_culture',
    limit: 50,
  },

  // ==================== 日本官方 ACG / VTuber / 遊戲 ====================
  {
    id: 'acg-automaton-jp',
    url: 'https://automaton-media.com/feed/',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'automaton',
    publisherName: 'AUTOMATON JP',
    defaultCategory: 'game',
    limit: 45,
  },
  {
    id: 'acg-animeanime',
    url: 'https://animeanime.jp/rss/index.rdf',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'animeanime',
    publisherName: 'アニメ！アニメ！',
    defaultCategory: 'anime',
    limit: 45,
  },
  {
    id: 'acg-4gamer',
    url: 'https://www.4gamer.net/rss/index.xml',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: '4gamer',
    publisherName: '4Gamer.net',
    defaultCategory: 'game',
    limit: 50,
  },
  {
    id: 'acg-panora-vtuber',
    url: 'https://panora.tokyo/archives/category/vtuber/feed',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'panora',
    publisherName: 'PANORA (VTuber)',
    defaultCategory: 'vtuber',
    limit: 25,
  },
  {
    id: 'acg-mogulive-vtuber',
    url: 'https://www.moguravr.com/feed/',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'mogulive',
    publisherName: 'MoguLive (VTuber)',
    defaultCategory: 'vtuber',
    limit: 20,
  },
  {
    id: 'acg-hololive-pro',
    url: 'https://hololivepro.com/news/feed/',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'hololive',
    publisherName: 'Hololive 官方公告',
    defaultCategory: 'vtuber',
    limit: 20,
  },
  {
    id: 'acg-hololive-main',
    url: 'https://hololive.hololivepro.com/news/feed/',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'hololive',
    publisherName: 'Hololive 官方公告',
    defaultCategory: 'vtuber',
    limit: 20,
  },

  // ==================== 歐美／全球 ACG & 遊戲 ====================
  {
    id: 'acg-ann',
    url: 'https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'ann',
    publisherName: 'Anime News Network',
    defaultCategory: 'anime',
    limit: 45,
  },
  {
    id: 'acg-siliconera',
    url: 'https://www.siliconera.com/feed/',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'siliconera',
    publisherName: 'Siliconera',
    defaultCategory: 'game',
    limit: 25,
  },

  // ==================== 官方社群即時快訊 (Bluesky 官帳 RSS / YouTube 官頻) ====================
  {
    id: 'acg-yt-milpro',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCbntVBSebvO5zT3cQYIxbWQ',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'yt_milpro',
    publisherName: '▶️ ミリプロ 官方頻道',
    defaultCategory: 'vtuber',
    isSocialFeed: true,
    limit: 15,
  },
  {
    id: 'acg-yt-hololive',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCJFZiqLMntJufDCHc6bQixg',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'yt_hololive',
    publisherName: '▶️ Hololive 官方頻道',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 15,
  },
  {
    id: 'acg-yt-nintendo',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCkH3CcMfqww9RsZvPRPkAJA',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'yt_nintendo',
    publisherName: '▶️ Nintendo 官方頻道',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 15,
  },
  {
    id: 'acg-bsky-automaton',
    url: 'https://bsky.app/profile/automaton-media.com/rss',
    scope: 'acg',
    countryCode: 'JP',
    countryName: '日本官方',
    region: '日本官方',
    publisherId: 'bsky_automaton',
    publisherName: '🦋 AUTOMATON 官帳',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 25,
  },
  {
    id: 'acg-bsky-gematsu',
    url: 'https://bsky.app/profile/gematsu.com/rss',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'bsky_gematsu',
    publisherName: '🦋 Gematsu 官帳',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 25,
  },
  {
    id: 'acg-bsky-ann',
    url: 'https://bsky.app/profile/animenewsnetwork.com/rss',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'bsky_ann',
    publisherName: '🦋 ANN 動漫官帳',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 25,
  },
  {
    id: 'acg-bsky-wario64',
    url: 'https://bsky.app/profile/wario64.bsky.social/rss',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'bsky_wario64',
    publisherName: '🦋 Wario64 遊戲快訊',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 25,
  },
  {
    id: 'acg-bsky-ign',
    url: 'https://bsky.app/profile/ign.com/rss',
    scope: 'acg',
    countryCode: 'GLOBAL',
    countryName: '歐美／國際',
    region: '歐美／國際',
    publisherId: 'bsky_ign',
    publisherName: '🦋 IGN 官方動態',
    defaultCategory: 'social',
    isSocialFeed: true,
    limit: 20,
  },
];

/**
 * VTuber Agency -> Affiliated Talents Official X (Twitter) directory.
 * Clicking an agency expands an interactive talent picker menu.
 */
const ACG_VTUBER_AGENCIES = [
  {
    id: 'milpro',
    name: 'ミリプロ (Million Production)',
    shortName: 'ミリプロ',
    icon: '🎀',
    color: '#ec4899',
    officialHandle: '@Mil_Pro_',
    officialX: 'https://x.com/Mil_Pro_',
    officialSite: 'https://milpr.com/',
    searchKeyword: 'ミリプロ',
    groups: [
      {
        label: '0期生・創設成員',
        talents: [
          { name: '甘狼このみ', handle: '@AmakamiKonomi', url: 'https://x.com/AmakamiKonomi' },
          { name: '小廻こま', handle: '@komawarikoma', url: 'https://x.com/komawarikoma' },
        ],
      },
      {
        label: 'ミリプロ SONA',
        talents: [
          { name: '音ノ乃のの', handle: '@_nonono_nono', url: 'https://x.com/_nonono_nono' },
          { name: 'あくび・でもんすぺーど', handle: '@akubiu_uzz', url: 'https://x.com/akubiu_uzz' },
          { name: '鹿乃まほろ', handle: '@kano_2525', url: 'https://x.com/kano_2525' },
        ],
      },
      {
        label: 'ミリプロ NOVA',
        talents: [
          { name: '音ノ瀬らこ', handle: '@otonoseraco', url: 'https://x.com/otonoseraco' },
          { name: 'ゆらぎゆら', handle: '@_YuraYuragi', url: 'https://x.com/_YuraYuragi' },
          { name: '虹深°ぬふ', handle: '@nijipukanuhu', url: 'https://x.com/nijipukanuhu' },
          { name: '海琳あおい', handle: '@MitamaAoi', url: 'https://x.com/MitamaAoi' },
        ],
      },
      {
        label: 'ミリプロ UNI',
        talents: [
          { name: '眠雲ツクリ', handle: '@NemukumoTsukuri', url: 'https://x.com/NemukumoTsukuri' },
          { name: '雨夜リズ', handle: '@amayoliz_', url: 'https://x.com/amayoliz_' },
          { name: '夕霧レイ', handle: '@YugiriRay', url: 'https://x.com/YugiriRay' },
          { name: '旋風マヨイ', handle: '@TsumujiMayoi', url: 'https://x.com/TsumujiMayoi' },
        ],
      },
    ],
  },
  {
    id: 'hololive_jp',
    name: 'Hololive (ホロライブ JP)',
    shortName: 'Hololive JP',
    icon: '🔷',
    color: '#06b6d4',
    officialHandle: '@hololivetv',
    officialX: 'https://x.com/hololivetv',
    officialSite: 'https://hololive.hololivepro.com/',
    searchKeyword: 'ホロライブ',
    groups: [
      {
        label: '人氣所屬藝人（JP）',
        talents: [
          { name: '星街すいせい', handle: '@suisei_hosimati', url: 'https://x.com/suisei_hosimati' },
          { name: 'さくらみこ', handle: '@sakuramiko35', url: 'https://x.com/sakuramiko35' },
          { name: '白上フブキ', handle: '@shirakamifubuki', url: 'https://x.com/shirakamifubuki' },
          { name: '兎田ぺこら', handle: '@usadapekora', url: 'https://x.com/usadapekora' },
          { name: '宝鐘マリン', handle: '@houshoumarine', url: 'https://x.com/houshoumarine' },
          { name: '戌神ころね', handle: '@inugamikorone', url: 'https://x.com/inugamikorone' },
          { name: '猫又おかゆ', handle: '@nekomataokayu', url: 'https://x.com/nekomataokayu' },
          { name: '大空スバル', handle: '@oozorasubaru', url: 'https://x.com/oozorasubaru' },
          { name: '角巻わため', handle: '@tsunomakiwatame', url: 'https://x.com/tsunomakiwatame' },
          { name: '常闇トワ', handle: '@tokoyamitowa', url: 'https://x.com/tokoyamitowa' },
          { name: '雪花ラミィ', handle: '@yukihanalamy', url: 'https://x.com/yukihanalamy' },
          { name: '博衣こより', handle: '@hakuikoyori', url: 'https://x.com/hakuikoyori' },
          { name: 'ラプラス・ダークネス', handle: '@LaplusDarknesss', url: 'https://x.com/LaplusDarknesss' },
          { name: '儒烏風亭らでん', handle: '@juufuuteiraden', url: 'https://x.com/juufuuteiraden' },
        ],
      },
    ],
  },
  {
    id: 'hololive_en',
    name: 'Hololive English',
    shortName: 'Hololive EN',
    icon: '🌐',
    color: '#0284c7',
    officialHandle: '@hololive_En',
    officialX: 'https://x.com/hololive_En',
    officialSite: 'https://hololive.hololivepro.com/en/',
    searchKeyword: 'hololive',
    groups: [
      {
        label: '所屬藝人（EN）',
        talents: [
          { name: 'Mori Calliope', handle: '@moricalliope', url: 'https://x.com/moricalliope' },
          { name: 'Takanashi Kiara', handle: '@takanashikiara', url: 'https://x.com/takanashikiara' },
          { name: "Ninomae Ina'nis", handle: '@ninomaeinanis', url: 'https://x.com/ninomaeinanis' },
          { name: 'Ouro Kronii', handle: '@ourokronii', url: 'https://x.com/ourokronii' },
          { name: 'FUWAMOCO', handle: '@fuwamoco_en', url: 'https://x.com/fuwamoco_en' },
          { name: 'Koseki Bijou', handle: '@kosekibijou', url: 'https://x.com/kosekibijou' },
          { name: 'Nerissa Ravencroft', handle: '@nerissa_en', url: 'https://x.com/nerissa_en' },
        ],
      },
    ],
  },
  {
    id: 'nijisanji',
    name: 'にじさんじ (彩虹社)',
    shortName: 'にじさんじ',
    icon: '🌈',
    color: '#6366f1',
    officialHandle: '@nijisanji_app',
    officialX: 'https://x.com/nijisanji_app',
    officialSite: 'https://www.nijisanji.jp/',
    searchKeyword: 'にじさんじ',
    groups: [
      {
        label: '人氣所屬藝人',
        talents: [
          { name: '葛葉', handle: '@Vamp_Kuzu', url: 'https://x.com/Vamp_Kuzu' },
          { name: '叶', handle: '@Kanae_2434', url: 'https://x.com/Kanae_2434' },
          { name: '壱百満天原サロメ', handle: '@1000000lome', url: 'https://x.com/1000000lome' },
          { name: '剣持刀也', handle: '@rei_Toya_rei', url: 'https://x.com/rei_Toya_rei' },
          { name: '月ノ美兎', handle: '@MitoTsukino', url: 'https://x.com/MitoTsukino' },
          { name: '星川サラ', handle: '@Sara_Hoshikawa', url: 'https://x.com/Sara_Hoshikawa' },
          { name: '笹木咲', handle: '@saku_sasaki', url: 'https://x.com/saku_sasaki' },
          { name: '戌亥とこ', handle: '@inui_toko', url: 'https://x.com/inui_toko' },
        ],
      },
    ],
  },
  {
    id: 'vspo',
    name: 'ぶいすぽっ！ (VSPO!)',
    shortName: 'ぶいすぽっ！',
    icon: '⚡',
    color: '#8b5cf6',
    officialHandle: '@Vspo77',
    officialX: 'https://x.com/Vspo77',
    officialSite: 'https://vspo.jp/',
    searchKeyword: 'ぶいすぽ',
    groups: [
      {
        label: '人氣所屬藝人',
        talents: [
          { name: '花芽すみれ', handle: '@sumire_kaga', url: 'https://x.com/sumire_kaga' },
          { name: '胡桃のあ', handle: '@n0ah_kurumi', url: 'https://x.com/n0ah_kurumi' },
          { name: '橘ひなの', handle: '@hinano_tachiba7', url: 'https://x.com/hinano_tachiba7' },
          { name: '藍沢エマ', handle: '@Ema_Aizawa', url: 'https://x.com/Ema_Aizawa' },
          { name: '紫宮るな', handle: '@Runa_shinomiya', url: 'https://x.com/Runa_shinomiya' },
          { name: '紡木こかげ', handle: '@kokage_tsumugi', url: 'https://x.com/kokage_tsumugi' },
          { name: '千燈ゆうひ', handle: '@yuuhi_sendo', url: 'https://x.com/yuuhi_sendo' },
        ],
      },
    ],
  },
];

/**
 * Official X (Twitter) & Facebook quick-jump directory for games & anime publishers.
 */
const ACG_OFFICIAL_SOCIAL_LINKS = [
  // Games
  { group: '遊戲大廠官方', name: '任天堂 Nintendo', handle: '@Nintendo', platform: 'x', url: 'https://x.com/Nintendo' },
  { group: '遊戲大廠官方', name: 'PlayStation JP', handle: '@PlayStation_jp', platform: 'x', url: 'https://x.com/PlayStation_jp' },
  { group: '遊戲大廠官方', name: '原神 Genshin', handle: '@Genshin_7', platform: 'x', url: 'https://x.com/Genshin_7' },
  { group: '遊戲大廠官方', name: '崩壞：星穹鐵道', handle: '@houkaistarrail', platform: 'x', url: 'https://x.com/houkaistarrail' },
  { group: '遊戲大廠官方', name: '鳴潮 Wuthering', handle: '@WW_JP_Official', platform: 'x', url: 'https://x.com/WW_JP_Official' },
  { group: '遊戲大廠官方', name: '巴哈姆特電玩資訊站', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/gamer.com.tw' },
  { group: '遊戲大廠官方', name: '原神 台灣官方', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/Genshinimpact.tw' },
  { group: '遊戲大廠官方', name: 'PlayStation Taiwan', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/PlayStationTaiwan' },
  // Anime & Manga
  { group: '動漫／出版社官方', name: 'Comic Natalie', handle: '@comic_natalie', platform: 'x', url: 'https://x.com/comic_natalie' },
  { group: '動漫／出版社官方', name: '少年 Jump+', handle: '@shonenjump_plus', platform: 'x', url: 'https://x.com/shonenjump_plus' },
  { group: '動漫／出版社官方', name: 'Muse 木棉花', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/emuse.com.tw' },
  { group: '動漫／出版社官方', name: 'Ani-One 羚邦', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/ani1tw' },
  { group: '動漫／出版社官方', name: '台灣角川', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/tw.kadokawa' },
  { group: '動漫／出版社官方', name: '東立出版社', handle: 'Facebook 官方', platform: 'fb', url: 'https://www.facebook.com/TongLiComic' },
];

const ACG_RULES = {
  vtuber: {
    weight: 1.5,
    keywords: [
      'vtuber', 'v皮', 'hololive', 'ホロライブ', 'nijisanji', 'にじさんじ', '彩虹社', 'vspo', 'ぶいすぽ',
      'ミリプロ', 'million production', '甘狼このみ', '音ノ乃のの', 'あくび・でもんすぺーど', '音ノ瀬らこ',
      'ゆらぎゆら', '小廻こま', '眠雲ツクリ', '雨夜リズ', '虹深°ぬふ', '海琳あおい', '夕霧レイ', '旋風マヨイ', '鹿乃まほろ',
      'cover corp', 'anycolor', '虛擬主播', '虛擬youtuber', '星街彗星', '星街すいせい', '兔田佩克拉', '兎田ぺこら',
      '寶鐘瑪琳', '宝鐘マリン', '白上吹雪', '湊阿庫婭', '葛葉', '叶', '壱百満天原', '虛擬偶像', '初音未來', '初音ミク',
    ],
  },
  anime: {
    weight: 1.25,
    keywords: [
      '動畫', '新番', '劇場版', '動畫化', '聲優', 'pv', '預告', '開播', '播映', '視覺圖', '片頭曲', '片尾曲',
      'アニメ', '声優', '劇場版', '放送', '映画化', 'ova', 'anime', 'crunchyroll', 'episode', 'season 2', 'trailer',
      '木棉花', '羚邦', '咒術迴戰', '鬼滅之刃', '進擊的巨人', '葬送的芙莉蓮', '藥師少女', '薬屋のひとりごと', '海賊王', '柯南', '間諜家家酒',
    ],
  },
  manga: {
    weight: 1.3,
    keywords: [
      '漫畫', '輕小說', '連載', '單行本', '休刊', '完結', 'jump', '週刊少年', '角川', '東立', '尖端', '青文',
      '漫画', 'マンガ', 'ラノベ', 'ライトノベル', 'コミック', '連載', '単行本', 'manga', 'light novel', 'shonen jump', 'webtoon', '條漫',
    ],
  },
  game: {
    weight: 1.15,
    keywords: [
      '遊戲', '電玩', '手遊', 'steam', 'ps5', 'playstation', 'xbox', 'switch', '任天堂', 'nintendo', 'pc', 'dlc',
      '實機', '發售', '封測', '公測', '事前登錄', '改版', '聯動', '電競', 'lol', '英雄聯盟', '原神', '星穹鐵道', '鳴潮',
      '絕區零', '魔物獵人', '寶可夢', '薩爾達', '仁王', 'gta', 'game', 'gaming', 'rpg', 'mmorpg', 'fps', 'ゲーム', '新作', '配信',
    ],
  },
  acg_culture: {
    weight: 1.1,
    keywords: [
      '公仔', '模型', '景品', '一番賞', '黏土人', 'figma', 'cosplay', '同人', '漫博', 'ff', 'cwt', 'comiket', 'コミケ',
      '周邊', '快閃店', '聯名咖啡', '聖地巡禮', '二次元', '宅宅', '娃活', '痛包', 'figure', 'gacha', '扭蛋', '卡牌', 'tcg',
      'フィギュア', 'グッズ', 'コラボカフェ', 'コスプレ', '一番くじ',
    ],
  },
};

function classifyAcgArticle({ title = '', summary = '', contentText = '', defaultCategory = 'game', isSocialFeed = false }) {
  if (isSocialFeed || defaultCategory === 'social') {
    return {
      category: 'social',
      categoryLabel: ACG_CATEGORY_MAP.social.label,
    };
  }
  const titleLower = String(title || '').toLowerCase();
  const bodyLower = `${summary || ''} ${(contentText || '').slice(0, 600)}`.toLowerCase();

  let bestCat = defaultCategory && ACG_CATEGORY_MAP[defaultCategory] ? defaultCategory : 'game';
  let bestScore = 0;

  for (const [catId, rule] of Object.entries(ACG_RULES)) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (titleLower.includes(kw)) score += 3.2 * rule.weight;
      else if (bodyLower.includes(kw)) score += 1.0 * rule.weight;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = catId;
    }
  }

  return {
    category: bestCat,
    categoryLabel: (ACG_CATEGORY_MAP[bestCat] || ACG_CATEGORY_MAP.game).label,
  };
}

module.exports = {
  ACG_CATEGORIES,
  ACG_CATEGORY_MAP,
  ACG_REGIONS,
  ACG_PUBLISHERS,
  ACG_FEEDS,
  ACG_VTUBER_AGENCIES,
  ACG_OFFICIAL_SOCIAL_LINKS,
  classifyAcgArticle,
};
