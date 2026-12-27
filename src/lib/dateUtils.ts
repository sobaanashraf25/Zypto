
export const safeGetDate = (dateAny: any): Date => {
  if (!dateAny) return new Date();
  if (dateAny instanceof Date) return isNaN(dateAny.getTime()) ? new Date() : dateAny;
  
  // Handle Firestore Timestamp
  if (typeof dateAny === 'object' && typeof dateAny.toDate === 'function') {
    try {
      return dateAny.toDate();
    } catch (e) {
      // Fall through
    }
  }
  
  // Handle object with seconds/nanoseconds
  if (typeof dateAny === 'object' && dateAny !== null && 'seconds' in dateAny) {
    return new Date(dateAny.seconds * 1000);
  }

  // Try parsing string/number
  const date = new Date(dateAny);
  if (!isNaN(date.getTime())) {
    return date;
  }

  // Extreme fallback
  return new Date();
};

export const formatTime = (dateAny: any): string => {
  try {
    const date = safeGetDate(dateAny);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return 'Recently';
  }
};

export const formatDate = (dateAny: any): string => {
  try {
    const date = safeGetDate(dateAny);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return 'Recently';
  }
};
