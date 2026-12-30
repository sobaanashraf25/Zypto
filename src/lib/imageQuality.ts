/**
 * Upgrades supported public CDN image URLs to crisp high-resolution variants
 * while leaving signed URLs (e.g. Firebase Storage), data URIs, and relative
 * paths completely untouched so links never break.
 */
export function getHighResImageUrl(rawUrl?: string | null, maxWidth = 2400): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // Never mutate signed Firebase Storage or GCS URLs
    if (
      host.includes('firebasestorage.googleapis.com') ||
      host.includes('storage.googleapis.com') ||
      parsed.searchParams.has('token') ||
      parsed.searchParams.has('Signature')
    ) {
      return trimmed;
    }

    // Unsplash: request crisp high resolution without excessive dpr multiplication
    if (host.includes('images.unsplash.com')) {
      parsed.searchParams.set('w', String(maxWidth));
      parsed.searchParams.set('q', maxWidth >= 1400 ? '92' : '84');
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

    // Google Photos / usercontent (safe =sXXXX upgrade)
    if (host.includes('googleusercontent.com') && /=([sw]\d+|w\d+-h\d+)/i.test(trimmed)) {
      return trimmed.replace(/=([sw]\d+|w\d+-h\d+)[^&?]*/i, `=s${Math.min(maxWidth, 1600)}`);
    }

    // Cloudinary public transform URLs
    if (host.includes('res.cloudinary.com') && parsed.pathname.includes('/image/upload/')) {
      if (/\/image\/upload\/[^/]*(w_\d+|q_\d+|c_scale|c_fill)/i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(
          /\/image\/upload\/[^/]+\//i,
          `/image/upload/f_auto,q_auto:best,w_${Math.min(maxWidth, 1600)},c_limit/`
        );
      } else {
        parsed.pathname = parsed.pathname.replace(
          '/image/upload/',
          `/image/upload/f_auto,q_auto:best,w_${Math.min(maxWidth, 1600)},c_limit/`
        );
      }
      return parsed.toString();
    }

    // Shopify CDN
    if (host.includes('cdn.shopify.com')) {
      if (parsed.searchParams.has('width')) {
        parsed.searchParams.set('width', String(Math.min(maxWidth, 1600)));
        return parsed.toString();
      }
      parsed.pathname = parsed.pathname.replace(
        /_(pico|icon|thumb|small|compact|medium|large|grande|\d+x\d*)(?=\.(jpg|jpeg|png|webp|avif))/i,
        `_${Math.min(maxWidth, 1600)}x`
      );
      return parsed.toString();
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

/** High-resolution URL tailored for product cards and shelves (sharp without triggering CDN limits). */
export const getCardImageUrl = (rawUrl?: string | null): string => getHighResImageUrl(rawUrl, 720);

/** Ultra-sharp URL tailored for product detail view and fullscreen pinch-to-zoom. */
export const getZoomImageUrl = (rawUrl?: string | null): string => getHighResImageUrl(rawUrl, 1600);
