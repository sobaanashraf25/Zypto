export const playSound = (type: 'success' | 'click' | 'notification' | 'pop') => {
  // Subtle feedback only for key actions — avoid blocking iPhone Safari on every tap
  if (type === 'click') return;
  try {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const urls: Record<string, string> = {
      success: 'https://cdn.pixabay.com/download/audio/2021/08/04/audio_0625c1539c.mp3?filename=success-1-6297.mp3',
      notification: 'https://cdn.pixabay.com/download/audio/2021/08/04/audio_bb630cc098.mp3?filename=notification-2-269292.mp3',
      pop: 'https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8b8f72df1.mp3?filename=pop-39222.mp3',
    };

    const url = urls[type];
    if (url) {
      const audio = new Audio(url);
      audio.volume = 0.35;
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Ignore autoplay restrictions on iOS Safari / mobile browsers
        });
      }
    }
  } catch {
    // Never let audio errors interrupt the app
  }
};
