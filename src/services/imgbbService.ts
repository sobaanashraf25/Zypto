import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const MAX_FALLBACK_DIMENSION = 900;
const FALLBACK_JPEG_QUALITY = 0.72;
const MAX_FALLBACK_DATA_URL_BYTES = 450_000; // safe inside Firestore's 1MB doc limit

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, MAX_FALLBACK_DIMENSION / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * ratio));
    const targetH = Math.max(1, Math.round((img.height || 1) * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let quality = FALLBACK_JPEG_QUALITY;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > MAX_FALLBACK_DATA_URL_BYTES && quality > 0.35) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 750_000) {
      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = Math.max(1, Math.round(targetW * 0.65));
      smallCanvas.height = Math.max(1, Math.round(targetH * 0.65));
      const smallCtx = smallCanvas.getContext('2d');
      if (smallCtx) {
        smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
        dataUrl = smallCanvas.toDataURL('image/jpeg', 0.62);
      }
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const uploadImageToImgbb = async (file: File): Promise<string> => {
  let cloudName = 'dxk0bmtei';
  let uploadPreset = 'ml_default';

  try {
    const settingsDoc = await getDoc(doc(db, 'settings', 'shop'));
    if (settingsDoc.exists()) {
      const data = settingsDoc.data();
      if (data.cloudinaryCloudName) cloudName = data.cloudinaryCloudName.trim();
      if (data.cloudinaryUploadPreset) uploadPreset = data.cloudinaryUploadPreset.trim();
    }
  } catch (err) {
    console.warn('Failed to fetch shop settings for cloudinary config', err);
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json().catch(() => null);
      if (data?.secure_url) {
        return data.secure_url;
      }
    }
    console.warn('Cloudinary upload unavailable, using compressed local image fallback');
  } catch (err) {
    console.warn('Cloudinary upload failed, using compressed local image fallback', err);
  }

  // Guaranteed local fallback for images when external CDN upload is unavailable
  if (file.type.startsWith('image/')) {
    return compressImageToDataUrl(file);
  }
  throw new Error('Could not upload this file. Please try an image (JPG/PNG/WebP) or paste a direct link.');
};
