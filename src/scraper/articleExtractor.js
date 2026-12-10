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
  yahoo_tw: ['.caas-body', 'article .caas-content-wrapper', 'article'],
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

// Strictly skip ONLY raw JS/CSS code noise or pure standalone ad-prompt strings (never real news sentences!)
const STRICT_NON_ARTICLE_NOISE = [
  /(function\s*\(|window\.__|document\.getElementById|@media\s*\()/,
  /^(不用抽|不用搶|點我下載APP|請繼續往下閱讀\.\.\.?|免費訂閱|立即訂閱)$/,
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
      const t = $el.text().replace(/\s+/g, ' ').trim();
      if (t.length >= 25) {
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
  }

  const domTextLen = paragraphs.join('\n').length;

  // Use verbatim JSON-LD articleBody if DOM extraction was shorter or incomplete
  if (jsonLdBody.length >= 120 && (domTextLen < 120 || jsonLdBody.length > domTextLen * 1.45)) {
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

async function fetchAndExtractArticle(url, publisherId = '') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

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
