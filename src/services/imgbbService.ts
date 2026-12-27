import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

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
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('Cloudinary API error:', errorData);
      throw new Error(errorData.error?.message || 'Failed to upload image to Cloudinary');
    }
    
    let data;
    try {
      data = await response.json();
    } catch (err) {
      console.error('Failed to parse Cloudinary response as JSON', err);
      throw new Error('Invalid response from Cloudinary server');
    }

    if (!data.secure_url) {
      console.error('Cloudinary response missing secure_url:', data);
      throw new Error('Cloudinary failed to return image URL');
    }
    return data.secure_url;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      throw new Error('Upload timed out. Please try a smaller image or check your connection.');
    }
    throw error;
  }
};
