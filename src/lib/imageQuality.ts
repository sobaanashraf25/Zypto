/**
 * Normalizes pasted external image links so Google Images redirect links
 * (`google.com/imgres?imgurl=...`), Google redirect URLs (`google.com/url?...`),
 * Google Drive share links, and Bing image result links resolve directly to the
 * underlying high-resolution image file whenever possible.
 */
export function normalizeImageUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }

  // Handle protocol-relative URLs copied from web pages
  if (trimmed.startsWith('//')) {
    trimmed = `https:${trimmed}`;
  }

  // Auto-prepend https:// if user copied a bare domain/path
  if (!/^https?:\/\//i.test(trimmed) && /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    // 1. Google Images wrapper: https://www.google.com/imgres?imgurl=https://...
    if (host.includes('google.') && path.startsWith('/imgres')) {
      const imgUrl = parsed.searchParams.get('imgurl');
      if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
        return normalizeImageUrl(imgUrl);
      }
    }

    // 2. Google redirect wrapper: https://www.google.com/url?url=... or ?q=...
    if (host.includes('google.') && path === '/url') {
      const target = parsed.searchParams.get('url') || parsed.searchParams.get('q');
      if (target && /^https?:\/\//i.test(target) && !/google\.[^/]+\/(search|imgres)/i.test(target)) {
        return normalizeImageUrl(target);
      }
    }

    // 3. Bing Images wrapper: https://www.bing.com/images/search?...&mediaurl=...
    if (host.includes('bing.com') && path.includes('/images/search')) {
      const mediaUrl = parsed.searchParams.get('mediaurl');
      if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
        return normalizeImageUrl(mediaUrl);
      }
    }

    // 4. Google Drive share links -> direct high-res lh3.googleusercontent.com link
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const id = fileMatch?.[1] || parsed.searchParams.get('id');
      if (id) {
        return `https://lh3.googleusercontent.com/d/${id}=w1600`;
      }
    }

    // 5. Googleusercontent direct Drive link without size param -> request crisp 1600px
    if (host === 'lh3.googleusercontent.com' && path.startsWith('/d/') && !/=([sw]\d+)/i.test(trimmed)) {
      return `${trimmed}=w1600`;
    }

    // 6. Dropbox share links -> direct raw image
    if (host.includes('dropbox.com')) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return parsed.toString();
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

/**
 * Returns a clear, plain-language warning if the user pasted a web page URL
 * (such as a Google Search results link) instead of a direct image file URL.
 */
export function getImageLinkIssue(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return null;
  }

  const normalized = normalizeImageUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (
      host.includes('google.') &&
      (path.startsWith('/search') ||
        path.startsWith('/imgres') ||
        path.startsWith('/share') ||
        path.startsWith('/webhp') ||
        (path === '/url' && !parsed.searchParams.get('imgurl')))
    ) {
      return 'This is a Google Search page link, not an image. Open the photo, long-press it, tap "Copy image address" (or use Upload).';
    }

    if (host.includes('bing.com') && path.includes('/images/search')) {
      return 'This is a Bing Search page link, not an image. Long-press the photo and tap "Copy image address", or upload it directly.';
    }

    if (host.includes('drive.google.com') && !path.includes('/file/d/') && !parsed.searchParams.get('id')) {
      return 'Use a specific Google Drive file share link ("Anyone with the link"), or upload the image directly.';
    }

    if (host === 'share.google' || host.endsWith('.app.goo.gl') || host === 'images.app.goo.gl') {
      return 'Short share links open a web page, not an image file. Open the image and copy the direct image address, or upload it.';
    }

    if (
      host.includes('youtube.com') ||
      host.includes('youtu.be') ||
      host.includes('instagram.com') ||
      host.includes('facebook.com')
    ) {
      return 'This looks like a social/video page link, not a direct image URL. Upload the photo directly instead.';
    }

    return null;
  } catch {
    return 'Please paste a valid image link starting with https:// or upload a photo.';
  }
}

/**
 * Upgrades supported public CDN image URLs to crisp high-resolution variants
 * while leaving signed URLs (e.g. Firebase Storage), data URIs, and relative
 * paths completely untouched so links never break.
 */
export function getHighResImageUrl(rawUrl?: string | null, maxWidth = 2048): string {
  const normalized = normalizeImageUrl(rawUrl);
  if (!normalized || normalized.startsWith('data:') || normalized.startsWith('blob:') || normalized.startsWith('/')) {
    return normalized;
  }

  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();

    // Never mutate signed Firebase Storage or GCS URLs
    if (
      host.includes('firebasestorage.googleapis.com') ||
      host.includes('storage.googleapis.com') ||
      parsed.searchParams.has('token') ||
      parsed.searchParams.has('Signature')
    ) {
      return normalized;
    }

    // Unsplash: request crisp high resolution without excessive dpr multiplication
    if (host.includes('images.unsplash.com')) {
      parsed.searchParams.set('w', String(maxWidth));
      parsed.searchParams.set('q', maxWidth >= 1400 ? '92' : '86');
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'max');
      parsed.searchParams.delete('dpr');
      return parsed.toString();
    }

    // Pexels
    if (host.includes('images.pexels.com')) {
      parsed.searchParams.set('auto', 'compress');
      parsed.searchParams.set('cs', 'tinysrgb');
      parsed.searchParams.set('w', String(maxWidth));
      return parsed.toString();
    }

    // Google Photos / usercontent / Drive lh3 (safe =sXXXX / =wXXXX upgrade)
    if (host.includes('googleusercontent.com')) {
      const target = Math.min(maxWidth, 2048);
      if (/=([sw]\d+|w\d+-h\d+)/i.test(normalized)) {
        return normalized.replace(/=([sw]\d+|w\d+-h\d+)[^&?]*/i, `=s${target}`);
      }
      if (parsed.pathname.startsWith('/d/')) {
        return `${normalized}=w${target}`;
      }
    }

    // Cloudinary public transform URLs
    if (host.includes('res.cloudinary.com') && parsed.pathname.includes('/image/upload/')) {
      const target = Math.min(maxWidth, 2048);
      if (/\/image\/upload\/[^/]*(w_\d+|q_\d+|c_scale|c_fill)/i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(
          /\/image\/upload\/[^/]+\//i,
          `/image/upload/f_auto,q_auto:best,w_${target},c_limit/`
        );
      } else {
        parsed.pathname = parsed.pathname.replace(
          '/image/upload/',
          `/image/upload/f_auto,q_auto:best,w_${target},c_limit/`
        );
      }
      return parsed.toString();
    }

    // Shopify CDN
    if (host.includes('cdn.shopify.com')) {
      const target = Math.min(maxWidth, 2048);
      if (parsed.searchParams.has('width')) {
        parsed.searchParams.set('width', String(target));
        return parsed.toString();
      }
      parsed.pathname = parsed.pathname.replace(
        /_(pico|icon|thumb|small|compact|medium|large|grande|\d+x\d*)(?=\.(jpg|jpeg|png|webp|avif))/i,
        `_${target}x`
      );
      return parsed.toString();
    }

    return normalized;
  } catch {
    return normalized;
  }
}

/** High-resolution URL tailored for crisp 3x retina mobile product cards and shelves. */
export const getCardImageUrl = (rawUrl?: string | null): string => getHighResImageUrl(rawUrl, 960);

/** Ultra-sharp near-4K URL tailored for product detail view and fullscreen pinch-to-zoom. */
export const getZoomImageUrl = (rawUrl?: string | null): string => getHighResImageUrl(rawUrl, 2048);
