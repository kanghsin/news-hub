const cheerio = require('cheerio');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Publisher-specific CSS selectors for main article body (ordered by specificity)
 */
const PUBLISHER_SELECTORS = {
  cna: ['.paragraph', '.centralContent .article', 'article'],
  cna_intl: ['.paragraph', '.centralContent .article', 'article'],
  ltn: ['.text[itemprop="articleBody"]', '.whitecon .text', '.content .text', 'article'],
  ltn_intl: ['.text[itemprop="articleBody"]', '.whitecon .text', '.content .text', 'article'],
  ettoday: ['.story[itemprop="articleBody"]', '.story', 'article'],
  ettoday_intl: ['.story[itemprop="articleBody"]', '.story', 'article'],
  newtalk: ['#news_content', '.news_content', 'article'],
  newtalk_intl: ['#news_content', '.news_content', 'article'],
  yahoo_tw: ['.caas-body', 'article .caas-content-wrapper', 'article'],
  rti: ['.article-box', '.news-content', 'article .content', 'article'],
  udn: ['.article-content__editor', 'section.article-content__editor', '#story_body_content', 'article'],
  pts: ['.post-article', '.article-content', 'article'],
  newtalk: ['#news_content', '.news_content', 'article'],
  ettoday: ['.story[itemprop="articleBody"]', '.story', 'article'],
  thenewslens: ['section.article-body', '.article-body', '.article-content', '#article-content', 'article'],
  technews: ['.indent', '.entry-content', 'article'],
  twreporter: ['.article-body', 'article'],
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
  yahoo_us: ['.caas-body', 'article'],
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
  cna_sg: ['.text-long', '.content-wrapper', 'article'],
  abc_au: ['[data-component="ArticleBody"]', 'article'],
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

const REMOVE_SELECTORS = [
  'script', 'style', 'noscript', 'iframe', 'svg', 'form', 'button', 'input', 'nav', 'footer',
  'header', 'aside', '.ad', '.ads', '.advert', '.advertisement', '.related', '.recommend',
  '.share', '.social', '.comment', '.comments', '.breadcrumb', '.breadcrumbs', '.tag', '.tags',
  '.newsletter', '.subscribe', '.sidebar', '.promo', '.more-news', '.read-more', '.author-bio',
  '[aria-hidden="true"]', '[role="complementary"]', '[role="navigation"]', '.boxTitle',
  '.suggest', '.ext_link', '.fb-like', '.line-it-button', '.appE1121', '.before_ir', '.after_ir',
  '.related-news', '.more_news', '.photo_pop', '.copyright',
];

const JUNK_IMAGE_PATTERNS = [
  /logo/i, /icon/i, /avatar/i, /sprite/i, /pixel/i, /spacer/i, /blank/i, /placeholder/i,
  /button/i, /badge/i, /banner-ad/i, /doubleclick/i, /googlesyndication/i, /facebook\.com\/tr/i,
  /analytics/i, /1x1/i, /loading\.gif/i, /emoji/i, /share/i, /line_icon/i, /fb_icon/i,
  /\.svg(\?|$)/i, /^data:/i,
];

const BOILERPLATE_PATTERNS = [
  /^(延伸閱讀|相關新聞|看更多|更多新聞|立即訂閱|追蹤我們|記者.+報導$)/,
  /(不用抽|不用搶|點我下載APP|按我看活動辦法|一手掌握經濟脈動|請見自由時報|請繼續往下閱讀)/,
  /(日経の記事利用サービスについて|企業での記事共有や会議資料への転載)/,
  /(Copyright NHK|番組や記事を見るには「ご利用にあたって」|All rights reserved\.?$)/i,
  /^(▲|▼)$/,
  /(function\s*\(|window\.__|document\.getElementById|@media\s*\()/,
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

/**
 * Robust HTML buffer decoder supporting UTF-8, Big5, Shift_JIS, EUC-JP, GB18030, EUC-KR
 * Inspects HTTP Content-Type header, HTML <meta charset>, and falls back cleanly on U+FFFD mojibake.
 */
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

  // If UTF-8 produced mojibake replacement chars, test common CJK legacy encodings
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

/**
 * Decode any HTML entities and strip control/mojibake characters from text.
 */
function cleanText(raw) {
  if (!raw) return '';
  let s = String(raw);
  // Decode lingering HTML entities cleanly via cheerio if any '&' exists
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
    .replace(/\s+/g, ' ')
    .trim();
}

function isBoilerplateParagraph(text) {
  if (!text || text.length < 10) return true;
  for (const pat of BOILERPLATE_PATTERNS) {
    if (pat.test(text)) return true;
  }
  return false;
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
    if ((w > 0 && w < 90) || (h > 0 && h < 70)) return false;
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

function findBestContainer($, publisherId) {
  const specific = PUBLISHER_SELECTORS[publisherId] || [];
  const candidates = [...specific, ...GENERIC_SELECTORS];

  let bestEl = null;
  let bestScore = 0;

  for (const sel of candidates) {
    $(sel).each((_, el) => {
      const $el = $(el);
      const $p = $el.find('p');
      let textLen = 0;
      $p.each((__, p) => {
        const t = $(p).text().replace(/\s+/g, ' ').trim();
        if (t.length >= 18 && !isBoilerplateParagraph(t)) textLen += t.length;
      });
      if (textLen < 80) {
        textLen = Math.min($el.text().replace(/\s+/g, ' ').trim().length, 800) * 0.45;
      }
      const boost = specific.includes(sel) ? 1.45 : 1.0;
      const score = textLen * boost;
      if (score > bestScore) {
        bestScore = score;
        bestEl = $el;
      }
    });
    if (bestScore >= 240 && specific.includes(sel)) {
      break;
    }
  }

  // Smart density fallback for modern React/Next.js sites with hashed class names (e.g. TwReporter)
  if (bestScore < 350) {
    $('section, div, main, article').each((_, el) => {
      const $el = $(el);
      let directLen = 0;
      $el.children('p').each((__, p) => {
        const t = $(p).text().replace(/\s+/g, ' ').trim();
        if (t.length >= 20 && !isBoilerplateParagraph(t)) directLen += t.length;
      });
      if (directLen > bestScore) {
        bestScore = directLen;
        bestEl = $el;
      }
    });
  }

  return bestEl;
}

function splitCleanParagraphs(longText) {
  const cleaned = cleanText(longText);
  if (!cleaned) return [];
  const rawParts = String(longText)
    .split(/\r?\n+/)
    .map((s) => cleanText(s))
    .filter((s) => s.length >= 15 && !isBoilerplateParagraph(s));

  if (rawParts.length >= 2) return rawParts;

  // Split single giant paragraph into comfortable reading chunks (~160-260 chars per paragraph)
  const sentences = cleaned.split(/(?<=[。！？.!?])\s*/).filter(Boolean);
  const chunks = [];
  let buf = '';
  for (const sent of sentences) {
    buf += (buf && /[A-Za-z0-9]$/.test(buf) ? ' ' : '') + sent;
    if (buf.length >= 170) {
      if (!isBoilerplateParagraph(buf)) chunks.push(buf.trim());
      buf = '';
    }
  }
  if (buf.trim().length >= 15 && !isBoilerplateParagraph(buf)) {
    chunks.push(buf.trim());
  }
  return chunks;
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

  const metaDescription = cleanText(
    $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') ||
      ''
  );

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

  // Remove unwanted clutter
  $(REMOVE_SELECTORS.join(',')).remove();

  const $container = findBestContainer($, publisherId);

  const blocks = [];
  const paragraphs = [];
  const images = [];
  const seenImages = new Set();
  const seenParagraphs = new Set();

  function addImage(url, alt = '', caption = '') {
    if (!url || seenImages.has(url)) return false;
    seenImages.add(url);
    images.push({
      url,
      alt: cleanText(alt).slice(0, 200),
      caption: cleanText(caption).slice(0, 300),
    });
    return true;
  }

  if ($container && $container.length) {
    $container.find('h2, h3, p, blockquote, figure, img').each((_, el) => {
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

      if (tag === 'img') {
        if ($el.closest('figure').length) return;
        const url = extractImageUrlFromEl($el, pageUrl);
        const alt = cleanText($el.attr('alt') || $el.attr('title') || '');
        if (url && addImage(url, alt, '')) {
          blocks.push({ type: 'image', url, alt, caption: '' });
        }
        return;
      }

      if (tag === 'p' && ($el.closest('figcaption').length || $el.closest('blockquote').length)) {
        return;
      }

      const text = cleanText($el.text());
      if (!text || text.length < 12 || isBoilerplateParagraph(text)) return;

      const dedupKey = text.slice(0, 80);
      if (seenParagraphs.has(dedupKey)) return;
      seenParagraphs.add(dedupKey);

      if (tag === 'h2' || tag === 'h3') {
        if (text.length <= 120) {
          blocks.push({ type: 'heading', text });
          paragraphs.push(text);
        }
      } else if (tag === 'blockquote') {
        blocks.push({ type: 'quote', text });
        paragraphs.push(text);
      } else {
        blocks.push({ type: 'paragraph', text });
        paragraphs.push(text);
      }
    });
  }

  const domTextLen = paragraphs.join('\n').length;

  // Use JSON-LD articleBody if DOM extraction came up short OR JSON-LD is substantially more complete
  if (jsonLdBody.length >= 180 && (domTextLen < 180 || jsonLdBody.length > domTextLen * 1.75)) {
    const ldParts = splitCleanParagraphs(jsonLdBody);
    if (ldParts.length > 0) {
      // Preserve extracted inline images, replace truncated DOM paragraphs with complete JSON-LD paragraphs
      const imageBlocks = blocks.filter((b) => b.type === 'image');
      blocks.length = 0;
      paragraphs.length = 0;
      ldParts.forEach((part, idx) => {
        paragraphs.push(part);
        blocks.push({ type: 'paragraph', text: part });
        if (idx === 1 && imageBlocks[0]) blocks.push(imageBlocks[0]);
      });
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
      : (paragraphs[0] || '').slice(0, 220)) || '';

  return {
    contentText,
    contentHtml,
    images: images.slice(0, 15),
    coverImage,
    summary: cleanText(summary).slice(0, 320),
    success: contentText.length >= 80,
  };
}

async function fetchAndExtractArticle(url, publisherId = '') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-TW,zh;q=0.9,ja;q=0.8,en-US;q=0.7,en;q=0.6',
        'Cache-Control': 'no-cache',
      },
    });

    if (!res.ok) {
      return { success: false, error: `HTTP ${res.status}` };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('html') && !contentType.includes('xml') && !contentType.includes('text')) {
      return { success: false, error: `Unsupported content-type: ${contentType}` };
    }

    const arrayBuf = await res.arrayBuffer();
    const html = decodeHtmlBuffer(arrayBuf, contentType);
    const finalUrl = res.url || url;
    return extractFromHtml(html, finalUrl, publisherId);
  } catch (err) {
    return { success: false, error: err.message || 'Fetch error' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  fetchAndExtractArticle,
  extractFromHtml,
  decodeHtmlBuffer,
  cleanText,
  escapeHtml,
  resolveUrl,
  USER_AGENT,
};
