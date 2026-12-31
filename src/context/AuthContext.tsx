import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, getRedirectResult, User } from 'firebase/auth';
import { doc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';
import { toast } from 'sonner';
import { ADMIN_EMAILS } from '../constants';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isShop: boolean;
  isDelivery: boolean;
  updateProfile: (data: Partial<UserProfile>, options?: { showToast?: boolean }) => Promise<void>;
  buySubscription: () => Promise<void>;
  toggleFavorite: (productId: string) => Promise<void>;
  isFavorite: (productId: string) => boolean;
  hasGoldSubscription: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err?.code && err.code !== 'auth/popup-closed-by-user') {
        console.warn('Redirect sign-in result warning:', err);
      }
    });

    let profileUnsubscribe: (() => void) | null = null;
    // Safety timeout: never leave the app stuck on loading if auth/profile sync stalls
    const loadingTimer = setTimeout(() => {
      setLoading(false);
    }, 4000);

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      // Clean up previous profile listener
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }

      if (fbUser) {
        setUser(fbUser);
        setLoading(true);
        
        // Setup real-time listener for user profile
        const userRef = doc(db, 'users', fbUser.uid);
        profileUnsubscribe = onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            const isEmailAdmin = fbUser.email && ADMIN_EMAILS.includes(fbUser.email);
            
            if (isEmailAdmin && data.role !== 'admin') {
              updateDoc(userRef, { role: 'admin' }).catch(() => {});
              setProfile(data);
              setLoading(false);
            } else {
              setProfile(data);
              setLoading(false);
            }
          } else {
            // Document doesn't exist yet, create initial profile
            const isEmailAdmin = fbUser.email && ADMIN_EMAILS.includes(fbUser.email);
            const newProfile: UserProfile = {
              uid: fbUser.uid,
              name: fbUser.displayName || '',
              email: fbUser.email || '',
              phone: fbUser.phoneNumber || '',
              role: isEmailAdmin ? 'admin' : 'user',
              createdAt: new Date().toISOString(),
            };
            setProfile(newProfile);
            setLoading(false);
            setDoc(userRef, newProfile).catch((err) => {
              console.warn("Initial profile create warning:", err);
            });
          }
        }, (error) => {
          console.error("Profile sync error:", error);
          setLoading(false);
        });
      } else {
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(loadingTimer);
      unsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, []);

  const updateProfile = async (data: Partial<UserProfile>, options?: { showToast?: boolean }) => {
    const currentUser = user || auth.currentUser;
    if (!currentUser) {
      throw new Error('No authenticated user session');
    }
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      await setDoc(userRef, { uid: currentUser.uid, ...data }, { merge: true });
      
      // Optimistically update state so that immediately following navigation
      // checks (like ProtectedRoute) get the expected role right away.
      setProfile(prev => prev ? { ...prev, ...data } : ({ uid: currentUser.uid, ...data } as UserProfile));
      
      if (options?.showToast) {
        toast.success('Profile updated', { id: 'profile-toast' });
      }
    } catch (error) {
      console.error("Profile update error:", error);
      toast.error('Failed to update profile', { id: 'profile-toast' });
      throw error;
    }
  };

  const buySubscription = async () => {
    const currentUser = user || auth.currentUser;
    if (!currentUser) {
      toast.error('Please login to buy subscription');
      return;
    }
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30);
    await updateProfile({
      subscription: {
        active: true,
        expiryDate: expiryDate.toISOString(),
        type: 'GOLD'
      }
    });
    toast.success('Zypto Pro Activated! Enjoy free delivery for 30 days.');
  };

  const toggleFavorite = async (productId: string) => {
    const currentUser = user || auth.currentUser;
    if (!currentUser || !profile) {
      toast.error('Please login to save favorites');
      return;
    }
    const favorites = profile.favorites || [];
    const isFav = favorites.includes(productId);
    const newFavorites = isFav 
      ? favorites.filter(id => id !== productId) 
      : [...favorites, productId];
    
    try {
      await updateProfile({ favorites: newFavorites });
      toast.success(isFav ? 'Removed from favorites' : 'Added to favorites', { id: 'favorite-toast' });
    } catch (error) {
      // toast.error handled in updateProfile
    }
  };

  const isFavorite = React.useCallback((productId: string) => {
    return profile?.favorites?.includes(productId) || false;
  }, [profile]);

  const hasGoldSubscription = React.useMemo(() => !!profile?.subscription?.active && new Date(profile.subscription.expiryDate) > new Date(), [profile]);

  return (
    <AuthContext.Provider value={{ 
      user, profile, loading, 
      isAdmin: profile?.role === 'admin' || (!!user?.email && ADMIN_EMAILS.includes(user.email)), 
      isShop: profile?.role === 'shop',
      isDelivery: profile?.role === 'delivery',
      updateProfile, buySubscription, toggleFavorite, isFavorite, hasGoldSubscription
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
