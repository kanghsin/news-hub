const cheerio = require('cheerio');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Publisher-specific CSS selectors for main article body (ordered by specificity).
 * Designed to capture the COMPLETE verbatim article without dropping paragraphs.
 */
const PUBLISHER_SELECTORS = {
  cna: ['.centralContent .paragraph:not(.moreArticle):not(.appDownload)', '.paragraph:not(.moreArticle):not(.appDownload)', 'article'],
  cna_intl: ['.centralContent .paragraph:not(.moreArticle):not(.appDownload)', '.paragraph:not(.moreArticle):not(.appDownload)', 'article'],
  ltn: ['.text[itemprop="articleBody"]', '.whitecon .text', '.content .text', '.text', 'article'],
  ltn_intl: ['.text[itemprop="articleBody"]', '.whitecon .text', '.content .text', '.text', 'article'],
  yahoo_tw: ['.atoms', '.caas-body', 'article .caas-content-wrapper'],
  rti: ['.article-box', '.news-content', 'article .content', 'article'],
  udn: ['.article-content__editor', 'section.article-content__editor', '#story_body_content', 'article'],
  pts: ['.post-article', '.article-content', 'article'],
  newtalk: ['#news_content', '.news_content', 'article'],
  newtalk_intl: ['#news_content', '.news_content', 'article'],
  ettoday: ['.story[itemprop="articleBody"]', '.story', 'article'],
  ettoday_intl: ['.story[itemprop="articleBody"]', '.story', 'article'],
  thenewslens: ['section.article-body', '.article-body', '.article-content', '#article-content', 'article'],
  technews: ['.indent', '.entry-content', 'article'],
  twreporter: ['.article-body', 'article'],
  tvbs: ['.article-editor-content', '#news_detail_div', 'article'],
  setn: ['#newsContent', '#Content1', 'article'],
  cts: ['.article-content', '.artical-content', 'article'],
  nownews: ['article[itemprop="articleBody"]', '.news-article', '#articleContent', '.flexCol', 'article'],
  taisounds: ['.news-content', '.article-content', '.news-wrap', 'article'],
  nextapple: ['article', '.post-content'],
  ctwant: ['article', '.p-article__content'],
  money_udn: ['#article_body', '.article-body__editor', 'article'],
  mirrormedia: ['article', '.story-content'],
  cw: ['.article__content', 'article'],
  inside: ['.article_content', 'article'],
  bbc: ['article', 'main [data-component="text-block"]', 'main'],
  bbc_zh: ['main', 'article'],
  bbc_us: ['article', 'main'],
  guardian: ['.article-body-commercial-selector', '[data-gu-name="body"]', 'article'],
  npr: ['#storytext', '.storytext', 'article'],
  cnbc: ['.ArticleBody-articleBody', '.group', 'article'],
  nyt: ['section[name="articleBody"]', '.StoryBodyCompanionColumn', 'article'],
  cbs: ['.content__body', 'section.content__body', 'article'],
  abc_us: ['article .Article__Content', '[data-testid="prism-article-body"]', 'article'],
  fox: ['.article-body', 'article'],
  nbc: ['.article-body__content', 'article'],
  marketwatch: ['.article__body', 'article'],
  scotusblog: ['.entry-content', '.post-content', 'article'],
  verge: ['.duet--article--article-body-component', 'article'],
  espn: ['.article-body', 'article'],
  yahoo_us: ['.atoms', '.caas-body', 'article .caas-content-wrapper'],
  techcrunch: ['.entry-content', '.article-content', 'article'],
  nhk: ['._1i1d7sh0', '.content--detail-body', '.body-text', 'section.content--detail-main'],
  asahi: ['.nfyQp', '.ArticleText', 'article'],
  yomiuri: ['.p-main-contents', '.c-article-body', 'article'],
  nikkei: ['[class*="articleBody"]', 'article'],
  sankei: ['.article-body', 'article'],
  tbs: ['.article-body', '.article-content', 'article'],
  yahoo_jp: ['.article_body', 'article'],
  nippon: ['.editArea', '.article-body', 'article'],
  japantimes: ['.article-body', '#jtarticle', 'article'],
  mainichi: ['.articledetail-body', 'article'],
  dw: ['.rich-text', 'article', 'main'],
  france24: ['.t-content__body', 'article'],
  yonhap: ['.story-news', '.article-txt', 'article'],
  kbs: ['.body_txt', '.fr-view'],
  cna_sg: ['.text-long', '.content-wrapper', 'article'],
  rthk: ['.itemFullText', '.itemIntroText'],
  tagesschau: ['article', '.article-body'],
  jiji: ['.ArticleText', 'article'],
  rfi: ['.t-content__body', 'article'],
  rfi_en: ['.t-content__body', 'article'],
  rfi_fr: ['.t-content__body', 'article'],
  abc_au: ['[data-component="ArticleBody"]', 'article'],
  // ACG / Gaming / Anime / VTuber dedicated selectors
  gnn: ['.GN-lbox3B', '#BH-master .GN-lbox3', '.GN-lbox3', 'article'],
  qooapp: ['.entry-content', '.article-content', 'article'],
  ettoday_game: ['.story[itemprop="articleBody"]', '.story', 'article'],
  gamme: ['.entry', '.post-content', 'article'],
  automaton: ['.entry-content', '.post-content', 'article'],
  animeanime: ['.arti-body', '.article-body', 'article'],
  '4gamer': ['.maintxt', '#main_box', 'article'],
  panora: ['.entry-content', '.post-content', 'article'],
  mogulive: ['.entry-content', '.article-body', 'article'],
  hololive: ['.entry-content', '.news_detail', 'article'],
  ann: ['.meat', '.article-body', 'article'],
  siliconera: ['.entry-content', 'article'],
};

const GENERIC_SELECTORS = [
  '[itemprop="articleBody"]',
  'article .entry-content',
  'article .post-content',
  'article .article-body',
  'article .article-content',
  'article',
  'main',
  '.article-content',
  '.article-body',
  '.story-body',
  '.post-content',
  '.entry-content',
];

// Only remove strictly non-article technical/ad/navigation chrome — NEVER remove article body wrappers!
const REMOVE_SELECTORS = [
  'script', 'style', 'noscript', 'iframe', 'svg', 'form', 'button', 'input', 'nav', 'footer',
  'aside', '.ad', '.ads', '.advert', '.advertisement', '.moreArticle', '.appDownload',
  '.appE1121', '.comment', '.comments', '.breadcrumb', '.breadcrumbs', '.sidebar',
  '[aria-hidden="true"]', '[role="complementary"]', '[role="navigation"]',
  '.fb-like', '.line-it-button', '.related-news', '.more_news', '.suggest',
];

const JUNK_IMAGE_PATTERNS = [
  /logo/i, /icon/i, /avatar/i, /sprite/i, /pixel/i, /spacer/i, /blank/i, /placeholder/i,
  /button/i, /badge/i, /banner-ad/i, /doubleclick/i, /googlesyndication/i, /facebook\.com\/tr/i,
  /analytics/i, /1x1/i, /loading\.gif/i, /emoji/i, /line_icon/i, /fb_icon/i,
  /\.svg(\?|$)/i, /^data:/i,
];

// Strictly skip ONLY raw JS/CSS code noise, bare URLs, placeholder literals, cookie banners, or pure standalone ad-prompt strings (never real news sentences!)
const STRICT_NON_ARTICLE_NOISE = [
  /^https?:\/\/\S+$/i,
  /^(none|null|undefined)$/i,
  /(function\s*\(|window\.__|document\.getElementById|@media\s*\()/,
  /^(不用抽|不用搶|點我下載APP|請繼續往下閱讀\.\.\.?|免費訂閱|立即訂閱)$/,
  /^(加入為\s*Google\s*偏好來源|將\s*Yahoo\s*設為首選來源)/,
  /^(【更多內容 請見影片】|訂閱【自由追新聞】|全新的視界！新聞話題不漏接)/,
  /KBS WORLD Radio网页正在应用Cookie/i,
  /^详细内容\s*>$/,
  /^Watch CBS News$/i,
  /^CBS News [A-Za-z ]+ (This Morning|at \d)/i,
  /^(Copyright NHK|番組や記事を見るには「ご利用にあたって」)/i,
  /^日経の記事利用サービスについて$/,
  /^企業での記事共有や会議資料への転載/,
];

function normalizeEncodingName(raw) {
  if (!raw) return '';
  const enc = String(raw).trim().toLowerCase().replace(/['"]/g, '');
  if (enc === 'utf8' || enc === 'utf-8') return 'utf-8';
  if (enc === 'big5' || enc === 'big5-hkscs' || enc === 'cp950') return 'big5';
  if (enc === 'shift_jis' || enc === 'shift-jis' || enc === 'sjis' || enc === 'x-sjis' || enc === 'windows-31j' || enc === 'ms932') return 'shift_jis';
  if (enc === 'euc-jp' || enc === 'euc_jp') return 'euc-jp';
  if (enc === 'gb2312' || enc === 'gbk' || enc === 'gb18030') return 'gb18030';
  if (enc === 'euc-kr' || enc === 'ks_c_5601-1987') return 'euc-kr';
  if (enc === 'iso-8859-1' || enc === 'latin1' || enc === 'windows-1252') return 'windows-1252';
  return enc;
}

function countReplacementChars(str) {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str.charCodeAt(i) === 0xfffd) count++;
  }
  return count;
}

function decodeHtmlBuffer(arrayBuf, contentType = '') {
  const bytes = new Uint8Array(arrayBuf);
  const headAscii = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 3072))).toString('latin1');

  const headerMatch = contentType.match(/charset=([^;\s]+)/i);
  const metaCharsetMatch =
    headAscii.match(/<meta[^>]+charset=["']?\s*([a-zA-Z0-9_-]+)/i) ||
    headAscii.match(/<meta[^>]+content=["'][^"']*charset=([a-zA-Z0-9_-]+)/i) ||
    headAscii.match(/<\?xml[^>]+encoding=["']([a-zA-Z0-9_-]+)["']/i);

  const declared = normalizeEncodingName(
    (metaCharsetMatch && metaCharsetMatch[1]) || (headerMatch && headerMatch[1]) || 'utf-8'
  );

  const tryDecode = (enc) => {
    try {
      return new TextDecoder(enc, { fatal: false }).decode(bytes);
    } catch {
      return null;
    }
  };

  let decoded = tryDecode(declared) || tryDecode('utf-8') || '';

  if (declared === 'utf-8' && countReplacementChars(decoded) >= 3) {
    let bestText = decoded;
    let bestBad = countReplacementChars(decoded);
    for (const fallbackEnc of ['big5', 'shift_jis', 'gb18030', 'euc-jp']) {
      const candidate = tryDecode(fallbackEnc);
      if (!candidate) continue;
      const bad = countReplacementChars(candidate);
      if (bad < bestBad) {
        bestBad = bad;
        bestText = candidate;
      }
      if (bestBad === 0) break;
    }
    decoded = bestText;
  }

  return decoded;
}

function cleanText(raw) {
  if (!raw) return '';
  let s = String(raw);
  if (s.includes('&') && /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s)) {
    try {
      s = cheerio.load(`<span>${s}</span>`)('span').text();
    } catch {
      // keep as-is
    }
  }
  return s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\u200B-\u200D\uFEFF\uFFFD]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function isStrictNoise(text) {
  if (!text) return true;
  for (const pat of STRICT_NON_ARTICLE_NOISE) {
    if (pat.test(text)) return true;
  }
  return false;
}

/**
 * Checks whether an ENTIRE article body / summary string is invalid garbage
 * (bare URL, literal "None"/"null", or short cookie consent notice).
 * Safe to call on multi-paragraph text without false positives on line-1 promo banners.
 */
function isEntireTextInvalid(text) {
  const s = cleanText(text || '');
  if (!s) return true;
  if (/^https?:\/\/\S+$/i.test(s)) return true;
  if (/^(none|null|undefined)$/i.test(s)) return true;
  if (s.length < 180 && /KBS WORLD Radio网页正在应用Cookie/i.test(s)) return true;
  return false;
}

/**
 * Strips individual strict-noise lines (e.g. Yahoo "加入為 Google 偏好來源" line 1)
 * while preserving 100% of real article paragraphs verbatim.
 */
function stripNoiseLines(text) {
  if (!text) return '';
  return String(text)
    .split(/\r?\n+/)
    .map((line) => cleanText(line))
    .filter((line) => line.length > 0 && !isStrictNoise(line))
    .join('\n\n')
    .trim();
}

function resolveUrl(rawUrl, baseUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return '';
  try {
    const u = new URL(trimmed, baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.href;
  } catch {
    return '';
  }
}

function pickBestSrcFromSrcset(srcset) {
  if (!srcset) return '';
  const candidates = srcset
    .split(',')
    .map((part) => {
      const pieces = part.trim().split(/\s+/);
      const url = pieces[0];
      const desc = pieces[1] || '1x';
      let score = 1;
      if (desc.endsWith('w')) score = parseInt(desc, 10) || 1;
      else if (desc.endsWith('x')) score = (parseFloat(desc) || 1) * 500;
      return { url, score };
    })
    .filter((c) => c.url);
  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].url;
}

function isLikelyContentImage(url, $img) {
  if (!url) return false;
  for (const pat of JUNK_IMAGE_PATTERNS) {
    if (pat.test(url)) return false;
  }
  if ($img) {
    const w = parseInt($img.attr('width') || '0', 10);
    const h = parseInt($img.attr('height') || '0', 10);
    if ((w > 0 && w < 80) || (h > 0 && h < 60)) return false;
  }
  return true;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractImageUrlFromEl($img, baseUrl) {
  const candidates = [
    $img.attr('data-src'),
    $img.attr('data-original'),
    $img.attr('data-lazy-src'),
    $img.attr('data-actualsrc'),
    $img.attr('data-url'),
    pickBestSrcFromSrcset($img.attr('data-srcset') || $img.attr('srcset')),
    $img.attr('src'),
  ];
  for (const cand of candidates) {
    const resolved = resolveUrl(cand, baseUrl);
    if (resolved && isLikelyContentImage(resolved, $img)) {
      return resolved;
    }
  }
  return '';
}

function findBestContainers($, publisherId) {
  const specific = PUBLISHER_SELECTORS[publisherId] || [];

  // First try publisher-specific selectors; if a selector matches multiple sibling body blocks (e.g. CNA .paragraph, BBC text-block), keep ALL of them!
  for (const sel of specific) {
    const $matches = $(sel);
    if (!$matches.length) continue;

    const validEls = [];
    let totalLen = 0;
    $matches.each((_, el) => {
      const $el = $(el);
      const t = $el.text().replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim();
      if (t.length >= 25 && !isStrictNoise(t)) {
        validEls.push($el);
        totalLen += t.length;
      }
    });
    if (totalLen >= 100 && validEls.length > 0) {
      return validEls;
    }
  }

  // Generic selector search
  let bestEl = null;
  let bestScore = 0;
  for (const sel of GENERIC_SELECTORS) {
    $(sel).each((_, el) => {
      const $el = $(el);
      let textLen = 0;
      $el.find('p').each((__, p) => {
        const t = $(p).text().replace(/\s+/g, ' ').trim();
        if (t.length >= 5) textLen += t.length;
      });
      if (textLen < 80) {
        textLen = Math.min($el.text().replace(/\s+/g, ' ').trim().length, 1500) * 0.5;
      }
      if (textLen > bestScore) {
        bestScore = textLen;
        bestEl = $el;
      }
    });
  }

  // Smart density fallback for React/Next.js sites with hashed class names (e.g. TwReporter)
  $('section, div, main, article').each((_, el) => {
    const $el = $(el);
    let directLen = 0;
    $el.children('p').each((__, p) => {
      const t = $(p).text().replace(/\s+/g, ' ').trim();
      if (t.length >= 10) directLen += t.length;
    });
    if (directLen > bestScore) {
      bestScore = directLen;
      bestEl = $el;
    }
  });

  return bestEl ? [bestEl] : [];
}

function splitJsonLdVerbatim(longText) {
  if (!longText) return [];
  // Preserve original paragraph breaks verbatim — do NOT drop or shorten lines
  const lines = String(longText)
    .split(/\r?\n+/)
    .map((s) => cleanText(s))
    .filter((s) => s.length > 0 && !isStrictNoise(s));
  return lines;
}

/**
 * Extract verbatim article blocks & images from Arc XP / Fusion.globalContent
 * embedded in public HTML (used by Chosun Ilbo, Sankei Shimbun, etc.).
 */
function extractArcFusionContent(html, pageUrl) {
  const marker = 'Fusion.globalContent=';
  let pos = html.indexOf(marker);
  let offset = marker.length;
  if (pos === -1) {
    const m = html.match(/Fusion\.globalContent\s*=\s*/);
    if (!m) return null;
    pos = m.index;
    offset = m[0].length;
  }
  const start = html.indexOf('{', pos + offset - 1);
  if (start === -1) return null;

  // Balanced-brace scan honoring JSON strings & escapes
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  const maxScan = Math.min(html.length, start + 600000);
  for (let i = start; i < maxScan; i++) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
  }
  if (end === -1) return null;

  let data;
  try {
    data = JSON.parse(html.slice(start, end));
  } catch {
    return null;
  }

  const elements = Array.isArray(data?.content_elements) ? data.content_elements : [];
  if (!elements.length) return null;

  const blocks = [];
  const paragraphs = [];
  const images = [];
  const seenImg = new Set();
  const seenTxt = new Set();

  const stripHtmlInline = (raw) => {
    if (!raw) return '';
    try {
      const $f = cheerio.load(`<div>${raw}</div>`);
      $f('br').replaceWith('\n');
      return $f('div').text();
    } catch {
      return String(raw).replace(/<[^>]+>/g, ' ');
    }
  };

  for (const el of elements) {
    if (!el || typeof el !== 'object') continue;
    if (el.type === 'text' || el.type === 'header' || el.type === 'quote') {
      const raw = el.content || (Array.isArray(el.content_elements) ? el.content_elements.map((c) => c.content || '').join('\n') : '');
      const lines = stripHtmlInline(raw)
        .split(/\r?\n+/)
        .map((s) => cleanText(s))
        .filter((s) => s.length > 0 && !isStrictNoise(s));
      for (const line of lines) {
        if (seenTxt.has(line)) continue;
        seenTxt.add(line);
        const type = el.type === 'header' ? 'heading' : el.type === 'quote' ? 'quote' : 'paragraph';
        blocks.push({ type, text: line });
        paragraphs.push(line);
      }
    } else if (el.type === 'list' && Array.isArray(el.items)) {
      for (const item of el.items) {
        const line = cleanText(stripHtmlInline(item?.content || ''));
        if (line && !isStrictNoise(line) && !seenTxt.has(line)) {
          seenTxt.add(line);
          blocks.push({ type: 'listitem', text: line });
          paragraphs.push(`• ${line}`);
        }
      }
    } else if (el.type === 'image' && el.url) {
      const u = resolveUrl(el.url, pageUrl);
      if (u && isLikelyContentImage(u, null) && !seenImg.has(u)) {
        seenImg.add(u);
        const caption = cleanText(el.caption || '');
        const alt = cleanText(el.alt_text || caption || '');
        images.push({ url: u, alt, caption });
        blocks.push({ type: 'image', url: u, alt, caption });
      }
    }
  }

  return paragraphs.length > 0 ? { blocks, paragraphs, images } : null;
}

function extractFromHtml(html, pageUrl, publisherId = '') {
  const $ = cheerio.load(html);

  const metaImages = [];
  const metaSelectors = [
    'meta[property="og:image"]',
    'meta[property="og:image:secure_url"]',
    'meta[name="twitter:image"]',
    'meta[name="twitter:image:src"]',
    'link[rel="image_src"]',
  ];
  for (const sel of metaSelectors) {
    $(sel).each((_, el) => {
      const raw = $(el).attr('content') || $(el).attr('href');
      const u = resolveUrl(raw, pageUrl);
      if (u && isLikelyContentImage(u, null) && !metaImages.includes(u)) {
        metaImages.push(u);
      }
    });
  }

  const rawMetaDesc = cleanText(
    $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') ||
      ''
  );
  const metaDescription = isStrictNoise(rawMetaDesc) ? '' : rawMetaDesc;

  // Extract JSON-LD articleBody / image if present
  let jsonLdBody = '';
  const jsonLdImages = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).html();
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const nodes = Array.isArray(parsed)
        ? parsed
        : parsed['@graph']
          ? parsed['@graph']
          : [parsed];
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        if (typeof node.articleBody === 'string' && node.articleBody.length > jsonLdBody.length) {
          jsonLdBody = node.articleBody.trim();
        }
        const img = node.image;
        if (typeof img === 'string') {
          const u = resolveUrl(img, pageUrl);
          if (u && isLikelyContentImage(u, null)) jsonLdImages.push(u);
        } else if (Array.isArray(img)) {
          for (const item of img) {
            const u = resolveUrl(typeof item === 'string' ? item : item?.url, pageUrl);
            if (u && isLikelyContentImage(u, null)) jsonLdImages.push(u);
          }
        } else if (img && typeof img.url === 'string') {
          const u = resolveUrl(img.url, pageUrl);
          if (u && isLikelyContentImage(u, null)) jsonLdImages.push(u);
        }
      }
    } catch {
      // Ignore malformed JSON-LD
    }
  });

  // Remove ONLY strictly non-article chrome (scripts, styles, ads, nav, comments)
  $(REMOVE_SELECTORS.join(',')).remove();

  const containers = findBestContainers($, publisherId);

  const blocks = [];
  const paragraphs = [];
  const images = [];
  const seenImages = new Set();
  const seenExactText = new Set();

  function addImage(url, alt = '', caption = '') {
    if (!url || seenImages.has(url)) return false;
    seenImages.add(url);
    images.push({
      url,
      alt: cleanText(alt),
      caption: cleanText(caption),
    });
    return true;
  }

  for (const $container of containers) {
    const startParagraphCount = paragraphs.length;
    $container.find('h2, h3, h4, p, li, blockquote, table, figure, figcaption, img').each((_, el) => {
      const tag = (el.tagName || '').toLowerCase();
      const $el = $(el);

      if (tag === 'figure') {
        const $img = $el.find('img').first();
        if ($img.length) {
          const url = extractImageUrlFromEl($img, pageUrl);
          const caption = cleanText($el.find('figcaption').text());
          const alt = cleanText($img.attr('alt') || '');
          if (url && addImage(url, alt, caption)) {
            blocks.push({ type: 'image', url, alt, caption });
          }
        }
        return;
      }

      if (tag === 'figcaption') {
        if ($el.closest('figure').length) return;
        const text = cleanText($el.text());
        if (text && !isStrictNoise(text) && !seenExactText.has(text)) {
          seenExactText.add(text);
          blocks.push({ type: 'caption', text });
          paragraphs.push(text);
        }
        return;
      }

      if (tag === 'table') {
        const rows = [];
        $el.find('tr').each((__, tr) => {
          const cells = [];
          $(tr)
            .find('th, td')
            .each((___, cell) => {
              const $c = $(cell).clone();
              $c.find('br').replaceWith('\n');
              cells.push({
                isHeader: (cell.tagName || '').toLowerCase() === 'th',
                text: cleanText($c.text()),
              });
            });
          if (cells.some((c) => c.text.length > 0)) {
            rows.push(cells);
          }
        });
        if (rows.length > 0) {
          blocks.push({ type: 'table', rows });
          for (const row of rows) {
            const line = row.map((c) => c.text).filter(Boolean).join(' | ');
            if (line && !seenExactText.has(line)) {
              seenExactText.add(line);
              paragraphs.push(line);
            }
          }
        }
        return;
      }

      if (tag === 'img') {
        if ($el.closest('figure').length) return;
        const url = extractImageUrlFromEl($el, pageUrl);
        const alt = cleanText($el.attr('alt') || $el.attr('title') || '');
        if (url && addImage(url, alt, '')) {
          blocks.push({ type: 'image', url, alt, caption: '' });
        }
        return;
      }

      // Avoid double-reading text inside nested block elements
      if (
        tag === 'p' &&
        ($el.closest('figcaption').length ||
          $el.closest('blockquote').length ||
          $el.closest('li').length ||
          $el.closest('table').length)
      ) {
        return;
      }
      if (tag === 'li' && ($el.closest('nav').length || $el.closest('table').length)) {
        return;
      }

      // Preserve <br> line breaks inside a paragraph verbatim
      const $clone = $el.clone();
      $clone.find('br').replaceWith('\n');
      const rawText = $clone.text();
      const lines = rawText
        .split(/\r?\n+/)
        .map((line) => cleanText(line))
        .filter((line) => line.length > 0 && !isStrictNoise(line));

      for (const text of lines) {
        // Exact-match dedup only (never drop different paragraphs that share a prefix)
        if (seenExactText.has(text)) continue;
        seenExactText.add(text);

        if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
          blocks.push({ type: 'heading', text });
          paragraphs.push(text);
        } else if (tag === 'blockquote') {
          blocks.push({ type: 'quote', text });
          paragraphs.push(text);
        } else if (tag === 'li') {
          blocks.push({ type: 'listitem', text });
          paragraphs.push(`• ${text}`);
        } else {
          blocks.push({ type: 'paragraph', text });
          paragraphs.push(text);
        }
      }
    });

    // Fallback for containers that place direct text + <br> without wrapping <p> tags (e.g., RTHK .itemFullText, KBS .body_txt)
    const addedLen = paragraphs.slice(startParagraphCount).join('').length;
    if (addedLen < 80) {
      const $clone = $container.clone();
      $clone.find('script, style, figure, figcaption, table, nav, aside').remove();
      $clone.find('br').replaceWith('\n');
      const directLines = $clone
        .text()
        .split(/\r?\n+/)
        .map((line) => cleanText(line))
        .filter((line) => line.length > 0 && !isStrictNoise(line));
      for (const text of directLines) {
        if (seenExactText.has(text)) continue;
        seenExactText.add(text);
        blocks.push({ type: 'paragraph', text });
        paragraphs.push(text);
      }
    }
  }

  const domTextLen = paragraphs.join('\n').length;

  // Use verbatim Arc XP / Fusion.globalContent if present and richer than DOM (e.g. Chosun Ilbo, Sankei)
  if (html.includes('Fusion.globalContent')) {
    const fusion = extractArcFusionContent(html, pageUrl);
    const fusionLen = fusion ? fusion.paragraphs.join('\n').length : 0;
    if (fusion && fusionLen >= 80 && (domTextLen < 120 || fusionLen > domTextLen * 1.25)) {
      blocks.length = 0;
      paragraphs.length = 0;
      for (const b of fusion.blocks) blocks.push(b);
      for (const p of fusion.paragraphs) paragraphs.push(p);
      for (const img of fusion.images) addImage(img.url, img.alt, img.caption);
    }
  }

  const activeTextLen = paragraphs.join('\n').length;

  // Use verbatim JSON-LD articleBody if DOM & Fusion extraction was shorter or incomplete
  if (jsonLdBody.length >= 120 && (activeTextLen < 120 || jsonLdBody.length > activeTextLen * 1.45)) {
    const ldParts = splitJsonLdVerbatim(jsonLdBody);
    if (ldParts.length > 0) {
      const imageBlocks = blocks.filter((b) => b.type === 'image');
      blocks.length = 0;
      paragraphs.length = 0;
      ldParts.forEach((part, idx) => {
        paragraphs.push(part);
        blocks.push({ type: 'paragraph', text: part });
        if (idx === 0 && imageBlocks[0]) blocks.push(imageBlocks[0]);
      });
      for (let i = 1; i < imageBlocks.length; i++) {
        blocks.push(imageBlocks[i]);
      }
    }
  }

  const heroCandidates = [...metaImages, ...jsonLdImages];
  for (const hUrl of heroCandidates) {
    addImage(hUrl, '', '');
  }

  const htmlParts = [];
  for (const b of blocks) {
    if (b.type === 'heading') {
      htmlParts.push(`<h3>${escapeHtml(b.text)}</h3>`);
    } else if (b.type === 'quote') {
      htmlParts.push(`<blockquote>${escapeHtml(b.text)}</blockquote>`);
    } else if (b.type === 'listitem') {
      htmlParts.push(`<p class="article-li">• ${escapeHtml(b.text)}</p>`);
    } else if (b.type === 'caption') {
      htmlParts.push(`<p class="article-note">${escapeHtml(b.text)}</p>`);
    } else if (b.type === 'table') {
      const rowsHtml = b.rows
        .map(
          (row) =>
            `<tr>${row
              .map((c) => (c.isHeader ? `<th>${escapeHtml(c.text)}</th>` : `<td>${escapeHtml(c.text)}</td>`))
              .join('')}</tr>`
        )
        .join('');
      htmlParts.push(`<div class="article-table-wrap"><table class="article-table">${rowsHtml}</table></div>`);
    } else if (b.type === 'image') {
      const capHtml = b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : '';
      htmlParts.push(
        `<figure class="article-figure"><img src="/api/image-proxy?url=${encodeURIComponent(b.url)}" data-original="${escapeHtml(b.url)}" alt="${escapeHtml(b.alt || b.caption)}" loading="lazy" />${capHtml}</figure>`
      );
    } else {
      htmlParts.push(`<p>${escapeHtml(b.text)}</p>`);
    }
  }

  const contentText = paragraphs.join('\n\n').trim();
  const contentHtml = htmlParts.join('\n');
  const coverImage = metaImages[0] || (images[0] ? images[0].url : '');
  const summary =
    (metaDescription && metaDescription.length > 20
      ? metaDescription
      : paragraphs[0] || '') || '';

  return {
    contentText,
    contentHtml,
    images: images.slice(0, 60),
    coverImage,
    summary: cleanText(summary).slice(0, 320),
    success: contentText.length >= 40,
  };
}

async function fetchHtmlPage(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-TW,zh;q=0.9,ja;q=0.8,en-US;q=0.7,en;q=0.6',
      },
    });

    if (res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
    }

    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('html') && !contentType.includes('xml') && !contentType.includes('text')) {
      return { ok: false, error: `Unsupported content-type: ${contentType}` };
    }

    const arrayBuf = await res.arrayBuffer();
    const html = decodeHtmlBuffer(arrayBuf, contentType);
    return { ok: true, html, finalUrl: res.url || url };
  } catch (err) {
    return { ok: false, error: err.message || 'Fetch error' };
  } finally {
    clearTimeout(timer);
  }
}

function getArticleSignature(urlStr) {
  try {
    const u = new URL(urlStr);
    // Strip trailing page segments like /2, /page/2, _2.html, -2.html to find canonical article stem
    let stem = u.pathname
      .replace(/\/page\/\d+\/?$/i, '')
      .replace(/\/p\d+\/?$/i, '')
      .replace(/\/\d{1,2}\/?$/, '')
      .replace(/[-_]\d{1,2}(\.(?:html?|aspx?|php))$/i, '$1')
      .replace(/\/+$/, '');
    // Extract longest numeric or slug ID token (e.g., 57933, 3149562, 2a29f2e7...)
    const tokens = stem.split('/').filter(Boolean);
    const lastToken = tokens[tokens.length - 1] || '';
    return { hostname: u.hostname, stem, lastToken };
  } catch {
    return { hostname: '', stem: '', lastToken: '' };
  }
}

function isSameArticlePaginationUrl(baseUrl, candidateUrl, expectedNextPage) {
  try {
    const baseU = new URL(baseUrl);
    const candU = new URL(candidateUrl);
    if (baseU.hostname !== candU.hostname) return false;
    if (candU.href === baseU.href) return false;

    const baseSig = getArticleSignature(baseUrl);
    const candSig = getArticleSignature(candidateUrl);

    // Must share either the same path stem OR the exact same non-trivial article ID token (e.g., /hk/articles/-/57933 vs /articles/-/57933?page=2)
    const sameStem = baseSig.stem && candSig.stem && baseSig.stem === candSig.stem;
    const sameIdToken =
      baseSig.lastToken.length >= 5 &&
      candSig.lastToken === baseSig.lastToken;

    if (!sameStem && !sameIdToken) return false;

    // Verify it actually advances to expectedNextPage (or a higher page number)
    const nextStr = String(expectedNextPage);
    for (const key of ['page', 'p', 'pg', 'pageNo', 'page_no']) {
      const v = candU.searchParams.get(key);
      if (v === nextStr) return true;
    }

    const pathPageRegex = new RegExp(
      `(?:/page/${nextStr}/?$|/p${nextStr}/?$|/${nextStr}/?$|[-_]${nextStr}(?:\\.(?:html?|aspx?|php))?$)`,
      'i'
    );
    if (pathPageRegex.test(candU.pathname)) return true;

    return false;
  } catch {
    return false;
  }
}

/**
 * Detect single-hop "Read Full Article / Continue Reading" gate links
 * (e.g. Yahoo!ニュース pickup -> /articles/..., TBS NEWS DIG -> ?display=1).
 */
function findFullArticleGateUrl(html, pageUrl) {
  const $ = cheerio.load(html);
  const baseU = new URL(pageUrl);

  // 1. Yahoo!ニュース pickup stub -> full article link
  if (baseU.hostname === 'news.yahoo.co.jp' && baseU.pathname.startsWith('/pickup/')) {
    let target = '';
    $('a[href]').each((_, el) => {
      if (target) return;
      const href = $(el).attr('href') || '';
      const txt = $(el).text().replace(/\s+/g, ' ').trim();
      if (/記事全文を読む|続きを読む/.test(txt) && href.includes('/articles/')) {
        target = resolveUrl(href, pageUrl);
      }
    });
    if (target) return target;
  }

  // 2. TBS NEWS DIG / similar "?display=1" or "続きを読む" on the exact same article
  let gateUrl = '';
  $('a[href]').each((_, el) => {
    if (gateUrl) return;
    const href = $(el).attr('href') || '';
    const txt = $(el).text().replace(/\s+/g, ' ').trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    if (/^(続きを読む|記事全文を読む|繼續閱讀|閱讀全文|查看全文|展開全文|Read full article|Continue reading)$/i.test(txt)) {
      const abs = resolveUrl(href, pageUrl);
      if (!abs || abs === pageUrl) return;
      try {
        const candU = new URL(abs);
        if (candU.hostname !== baseU.hostname) return;
        const baseSig = getArticleSignature(pageUrl);
        const candSig = getArticleSignature(abs);
        if (
          candU.pathname === baseU.pathname ||
          (baseSig.lastToken.length >= 5 && candSig.lastToken === baseSig.lastToken)
        ) {
          gateUrl = abs;
        }
      } catch {}
    }
  });

  return gateUrl;
}

/**
 * Detect the next-page URL of a multi-page paginated article (page 2, page 3, ...).
 * Strictly ignores "next DIFFERENT article" links like 下一則 / 下一篇.
 */
function findNextPageUrl(html, currentUrl, baseUrl, currentPageNum, visited) {
  const $ = cheerio.load(html);
  const nextPageNum = currentPageNum + 1;
  const candidates = [];

  const maybePreserveLocalePrefix = (absUrl) => {
    try {
      const b = new URL(baseUrl);
      const c = new URL(absUrl);
      // Preserve /hk/ or /zh-tw/ locale prefix if site's pagination link dropped it (e.g. nippon.com)
      const localeMatch = b.pathname.match(/^\/(hk|zh-tw|zh-hant|cn|tw)\//i);
      if (localeMatch && b.hostname === c.hostname && !c.pathname.toLowerCase().startsWith(localeMatch[0].toLowerCase())) {
        c.pathname = localeMatch[0].slice(0, -1) + c.pathname;
        return c.href;
      }
    } catch {}
    return absUrl;
  };

  $('link[rel="next"], a[href]').each((_, el) => {
    const $el = $(el);
    const href = $el.attr('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;

    const rel = ($el.attr('rel') || '').toLowerCase();
    const cls = ($el.attr('class') || '').toLowerCase();
    const txt = $el.text().replace(/\s+/g, ' ').trim();

    // Explicitly skip "next DIFFERENT article" links
    if (/(下一則|下一篇|上一則|上一篇|前一篇|前一則|next article|next story|previous|前のページ|前へ)/i.test(txt)) {
      return;
    }

    const rawAbs = resolveUrl(href, currentUrl);
    if (!rawAbs) return;
    const abs = maybePreserveLocalePrefix(rawAbs);
    if (visited.has(abs) || visited.has(rawAbs)) return;

    if (!isSameArticlePaginationUrl(baseUrl, abs, nextPageNum)) return;

    let priority = 0;
    if (rel === 'next') priority = 3;
    else if (/^(下一頁|下頁|次頁|次へ|次のページ|次の頁|Next|Next Page|下一頁[：:])/i.test(txt)) priority = 3;
    else if (txt === String(nextPageNum)) priority = 2;
    else if (/(next|page|paginat)/i.test(cls)) priority = 2;
    else priority = 1;

    candidates.push({ url: abs, priority });
  });

  if (!candidates.length) return '';
  candidates.sort((a, b) => b.priority - a.priority);
  return candidates[0].url;
}

function mergeArticlePages(pageResults) {
  if (pageResults.length === 1) return pageResults[0];

  const allParagraphs = [];
  const allHtmlParts = [];
  const allImages = [];
  const seenParagraphs = new Set();
  const seenImages = new Set();

  for (const res of pageResults) {
    if (!res) continue;

    // Deduplicate paragraphs verbatim across pages (e.g. if page 2 repeats the lead deck)
    const pageLines = (res.contentText || '').split(/\n\n+/).filter(Boolean);
    for (const line of pageLines) {
      if (!seenParagraphs.has(line)) {
        seenParagraphs.add(line);
        allParagraphs.push(line);
      }
    }

    if (res.contentHtml) {
      // Remove duplicate paragraphs in HTML cleanly by parsing blocks
      const $p = cheerio.load(`<div id="__root">${res.contentHtml}</div>`);
      $p('#__root')
        .children()
        .each((_, el) => {
          const outer = $p.html(el);
          if (!allHtmlParts.includes(outer)) {
            allHtmlParts.push(outer);
          }
        });
    }

    for (const img of res.images || []) {
      if (img && img.url && !seenImages.has(img.url)) {
        seenImages.add(img.url);
        allImages.push(img);
      }
    }
  }

  const first = pageResults[0];
  const contentText = allParagraphs.join('\n\n').trim();
  return {
    contentText,
    contentHtml: allHtmlParts.join('\n'),
    images: allImages.slice(0, 60),
    coverImage: first.coverImage || (allImages[0] ? allImages[0].url : ''),
    summary: first.summary || cleanText(allParagraphs[0] || '').slice(0, 320),
    pagesScraped: pageResults.length,
    success: contentText.length >= 40,
  };
}

async function fetchAndExtractArticle(url, publisherId = '') {
  const firstPage = await fetchHtmlPage(url, 9500);
  if (!firstPage.ok) {
    return { success: false, error: firstPage.error };
  }

  let activeHtml = firstPage.html;
  let activeUrl = firstPage.finalUrl;

  // Step 1: Follow single-hop full-article gate if page 1 is a summary stub (e.g. Yahoo JP pickup, TBS ?display=1)
  const gateUrl = findFullArticleGateUrl(activeHtml, activeUrl);
  if (gateUrl && gateUrl !== activeUrl) {
    const gateRes = await fetchHtmlPage(gateUrl, 8000);
    if (gateRes.ok) {
      activeHtml = gateRes.html;
      activeUrl = gateRes.finalUrl;
    }
  }

  const pageResults = [extractFromHtml(activeHtml, activeUrl, publisherId)];
  const visited = new Set([url, firstPage.finalUrl, activeUrl]);

  // Step 2: Follow same-article pagination (Page 2, Page 3, ... up to 8 pages)
  const MAX_PAGES = 8;
  let currentHtml = activeHtml;
  let currentUrl = activeUrl;

  for (let pageNum = 1; pageNum < MAX_PAGES; pageNum++) {
    const nextUrl = findNextPageUrl(currentHtml, currentUrl, activeUrl, pageNum, visited);
    if (!nextUrl) break;
    visited.add(nextUrl);

    const nextRes = await fetchHtmlPage(nextUrl, 6500);
    if (!nextRes.ok) break;
    visited.add(nextRes.finalUrl);

    const extracted = extractFromHtml(nextRes.html, nextRes.finalUrl, publisherId);
    if (!extracted.contentText || extracted.contentText.length < 30) break;

    // Guard against looping sites that serve page 1 content for ?page=2
    if (extracted.contentText === pageResults[pageResults.length - 1].contentText) break;

    pageResults.push(extracted);
    currentHtml = nextRes.html;
    currentUrl = nextRes.finalUrl;
  }

  return mergeArticlePages(pageResults);
}

module.exports = {
  fetchAndExtractArticle,
  extractFromHtml,
  decodeHtmlBuffer,
  cleanText,
  isStrictNoise,
  isEntireTextInvalid,
  stripNoiseLines,
  escapeHtml,
  resolveUrl,
  USER_AGENT,
};
