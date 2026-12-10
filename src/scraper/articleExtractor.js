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
  yahoo_tw: ['.caas-body', 'article .caas-content-wrapper', 'article'],
  rti: ['.article-box', '.news-content', 'article'],
  udn: ['.article-content__editor', 'section.article-content__editor', '#story_body_content', 'article'],
  pts: ['.post-article', '.article-content', 'article'],
  newtalk: ['#news_content', '.news_content', 'article'],
  ettoday: ['.story[itemprop="articleBody"]', '.story', 'article'],
  thenewslens: ['.article-content', '#article-content', 'article'],
  technews: ['.indent', '.entry-content', 'article'],
  twreporter: ['.article-body', 'article'],
  nippon: ['.editArea', '.article-body', 'article'],
  japantimes: ['.article-body', '#jtarticle', 'article'],
  mainichi: ['.articledetail-body', 'article'],
  bbc: ['article', 'main [data-component="text-block"]', 'main'],
  bbc_zh: ['main', 'article'],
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
  bbc_us: ['article', 'main'],
  techcrunch: ['.entry-content', '.article-content', 'article'],
  nhk: ['.content--detail-body', '.body-text', 'section.content--detail-main', 'article'],
  asahi: ['.nfyQp', '.ArticleText', 'article'],
  yomiuri: ['.p-main-contents', '.c-article-body', 'article'],
  nikkei: ['[class*="articleBody"]', 'article'],
  sankei: ['.article-body', 'article'],
  tbs: ['.article-body', '.article-content', 'article'],
  yahoo_jp: ['.article_body', 'article'],
  kyodo: ['.article-body', 'article'],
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
  '.suggest', '.ext_link', '.fb-like', '.line-it-button',
];

const JUNK_IMAGE_PATTERNS = [
  /logo/i, /icon/i, /avatar/i, /sprite/i, /pixel/i, /spacer/i, /blank/i, /placeholder/i,
  /button/i, /badge/i, /banner-ad/i, /doubleclick/i, /googlesyndication/i, /facebook\.com\/tr/i,
  /analytics/i, /1x1/i, /loading\.gif/i, /emoji/i, /share/i, /line_icon/i, /fb_icon/i,
  /\.svg(\?|$)/i, /^data:/i,
];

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
        const t = $(p).text().trim();
        if (t.length >= 15) textLen += t.length;
      });
      // Fallback if container has direct text / divs
      if (textLen < 80) {
        textLen = Math.min($el.text().replace(/\s+/g, ' ').trim().length, 800) * 0.5;
      }
      const boost = specific.includes(sel) ? 1.4 : 1.0;
      const score = textLen * boost;
      if (score > bestScore) {
        bestScore = score;
        bestEl = $el;
      }
    });
    if (bestScore >= 250 && specific.includes(sel)) {
      break;
    }
  }

  return bestEl;
}

function extractFromHtml(html, pageUrl, publisherId = '') {
  const $ = cheerio.load(html);

  // Extract OpenGraph / Twitter meta images and description BEFORE stripping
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

  const metaDescription =
    $('meta[property="og:description"]').attr('content') ||
    $('meta[name="description"]').attr('content') ||
    '';

  // Extract JSON-LD articleBody / image if present (great fallback for JS-heavy news sites!)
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
      alt: (alt || '').trim().slice(0, 200),
      caption: (caption || '').trim().slice(0, 300),
    });
    return true;
  }

  if ($container && $container.length) {
    // Walk paragraphs, headings, blockquotes, figures, and standalone images in document order
    $container.find('h2, h3, p, blockquote, figure, img').each((_, el) => {
      const tag = (el.tagName || '').toLowerCase();
      const $el = $(el);

      if (tag === 'figure') {
        const $img = $el.find('img').first();
        if ($img.length) {
          const url = extractImageUrlFromEl($img, pageUrl);
          const caption = $el.find('figcaption').text().replace(/\s+/g, ' ').trim();
          const alt = $img.attr('alt') || '';
          if (url && addImage(url, alt, caption)) {
            blocks.push({ type: 'image', url, alt, caption });
          }
        }
        return;
      }

      if (tag === 'img') {
        // Skip if already inside a figure we processed
        if ($el.closest('figure').length) return;
        const url = extractImageUrlFromEl($el, pageUrl);
        const alt = $el.attr('alt') || $el.attr('title') || '';
        if (url && addImage(url, alt, '')) {
          blocks.push({ type: 'image', url, alt, caption: '' });
        }
        return;
      }

      // Skip paragraphs nested inside figcaption or blockquote (handled separately)
      if (tag === 'p' && ($el.closest('figcaption').length || $el.closest('blockquote').length)) {
        return;
      }

      const text = $el.text().replace(/\s+/g, ' ').trim();
      if (!text || text.length < 12) return;

      // Skip boilerplate lines
      if (
        /^(延伸閱讀|相關新聞|看更多|更多新聞|立即訂閱|追蹤我們|記者.+報導$|▲|▼)/.test(text) &&
        text.length < 45
      ) {
        return;
      }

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

  // Fallback to JSON-LD articleBody if DOM extraction came up short
  if (paragraphs.join('\n').length < 150 && jsonLdBody.length > 150) {
    const parts = jsonLdBody
      .split(/\n+|\r\n+|(?<=[。！？.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 15);
    for (const part of parts) {
      if (!seenParagraphs.has(part.slice(0, 80))) {
        seenParagraphs.add(part.slice(0, 80));
        paragraphs.push(part);
        blocks.push({ type: 'paragraph', text: part });
      }
    }
  }

  // Ensure meta/JSON-LD images are included (prepend hero if not already in images)
  const heroCandidates = [...metaImages, ...jsonLdImages];
  for (const hUrl of heroCandidates) {
    addImage(hUrl, '', '');
  }

  // Render clean, safe HTML from blocks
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
    (metaDescription && metaDescription.trim().length > 20
      ? metaDescription.trim()
      : (paragraphs[0] || '').slice(0, 220)) || '';

  return {
    contentText,
    contentHtml,
    images: images.slice(0, 15),
    coverImage,
    summary: summary.replace(/\s+/g, ' ').slice(0, 320),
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
        'Accept-Language': 'zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7',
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
    // Detect Big5 if explicitly declared, otherwise UTF-8
    const charsetMatch = contentType.match(/charset=([^;]+)/i);
    let html = '';
    try {
      const enc = charsetMatch ? charsetMatch[1].trim().toLowerCase() : 'utf-8';
      html = new TextDecoder(enc === 'big5' ? 'big5' : 'utf-8').decode(arrayBuf);
    } catch {
      html = new TextDecoder('utf-8').decode(arrayBuf);
    }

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
  resolveUrl,
  USER_AGENT,
};
