/**
 * Normalize profile/media URLs. Optional CDN rewrite only when Vite env is set
 * (DigitalOcean CDN must be enabled first or images break).
 */
export function mediaUrl(url) {
  if (!url || typeof url !== 'string') return url;
  const useCdn = String(import.meta.env.VITE_SPACES_USE_CDN || '') === '1';
  if (!useCdn) return url;
  if (url.includes('.cdn.digitaloceanspaces.com')) return url;
  return url.replace('.digitaloceanspaces.com/', '.cdn.digitaloceanspaces.com/');
}

export function photoSrc(photo) {
  if (!photo) return null;
  if (typeof photo === 'string') return mediaUrl(photo);
  return mediaUrl(photo.url || null);
}

/** Warm browser cache for gallery images (2nd/3rd especially). */
export function prefetchPhotos(photos = [], { skipFirst = false } = {}) {
  if (typeof window === 'undefined' || !Array.isArray(photos)) return;
  photos.forEach((photo, index) => {
    if (skipFirst && index === 0) return;
    const src = photoSrc(photo);
    if (!src) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  });
}
