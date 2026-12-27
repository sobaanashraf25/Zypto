import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { ProductProvider, useProduct } from './ProductContext';
import { CartProvider, useCart } from './CartContext';
import { useLocation } from 'react-router-dom';
import { getCurrentLocation } from '../lib/location';

const AppContext = createContext<any>(undefined);

const ThemeSync: React.FC = () => {
  const product = useProduct();
  useEffect(() => {
    if (product.shopSettings?.primaryColor) {
      document.documentElement.style.setProperty('--color-primary', product.shopSettings.primaryColor);
    }
    if (product.shopSettings?.accentColor) {
      document.documentElement.style.setProperty('--color-accent', product.shopSettings.accentColor);
    }
  }, [product.shopSettings?.primaryColor, product.shopSettings?.accentColor]);
  return null;
};

const InnerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [language, setLanguage] = useState<'english' | 'hindi'>(() => {
    try {
      return (localStorage.getItem('language') as 'english' | 'hindi') || 'english';
    } catch (e) {
      return 'english';
    }
  });

  const auth = useAuth();
  const product = useProduct();
  const cart = useCart();

  useEffect(() => {
    try {
      localStorage.setItem('theme', 'light');
    } catch (e) {}
    document.documentElement.classList.remove('dark');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('language', language);
    } catch (e) {}
  }, [language]);

  useEffect(() => {
    const fetchLoc = async () => {
      const pos = await getCurrentLocation();
      if (pos) {
        setUserLocation({ lat: pos.lat, lng: pos.lng });
      } else {
        setUserLocation({ lat: 24.561414, lng: 84.793756 });
      }
    };
    fetchLoc();
  }, []);

  const value = React.useMemo(() => ({
    // AppContext values
    userLocation,
    updateUserLocation: setUserLocation,
    darkMode: false,
    toggleDarkMode: () => {},
    language,
    setLanguage,
    
    // AuthContext values
    user: auth.user,
    profile: auth.profile,
    loading: auth.loading || product.loading,
    isAdmin: auth.isAdmin,
    isShop: auth.isShop,
    isDelivery: auth.isDelivery,
    updateProfile: auth.updateProfile,
    buySubscription: auth.buySubscription,
    toggleFavorite: auth.toggleFavorite,
    isFavorite: auth.isFavorite,
    hasGoldSubscription: auth.hasGoldSubscription,
    
    // ProductContext values
    categories: product.categories,
    foodItems: product.foodItems,
    banners: product.banners,
    coupons: product.coupons,
    shops: product.shops,
    shopSettings: product.shopSettings,
    reviews: product.reviews,
    addCoupon: product.addCoupon,
    bulkDeleteProducts: product.bulkDeleteProducts,
    updateStock: product.updateStock,
    isShopClosed: product.isShopClosed,
    addReview: product.addReview,
    
    // CartContext values
    cart: cart.cart,
    addToCart: cart.addToCart,
    removeFromCart: cart.removeFromCart,
    updateCartItemQuantity: cart.updateCartItemQuantity,
    clearCart: cart.clearCart,
    orders: cart.orders,
    totalItems: cart.totalItems,
    subtotal: cart.subtotal,
    savings: cart.savings
  }), [userLocation, language, auth, product, cart]);

  return (
    <AppContext.Provider value={value}>
      <ThemeSync />
      {children}
    </AppContext.Provider>
  );
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <AuthProvider>
      <ProductProvider>
        <CartProvider>
          <InnerProvider>{children}</InnerProvider>
        </CartProvider>
      </ProductProvider>
    </AuthProvider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
