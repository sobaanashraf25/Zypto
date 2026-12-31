import React, { createContext, useContext, useState, useEffect } from 'react';
import { collection, onSnapshot, query, where, orderBy, doc, updateDoc, increment, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { CartItem, Order, FoodItem, FoodVariant, FoodExtra } from '../types';
import { useAuth } from './AuthContext';
import { useProduct } from './ProductContext';
import { toast } from 'sonner';
import { playSound } from '../lib/audio';

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: FoodItem, variant?: FoodVariant, instructions?: string, selectedExtras?: FoodExtra[]) => void;
  updateCartItemQuantity: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  orders: Order[];
  totalItems: number;
  subtotal: number;
  savings: number;
  recommendations: FoodItem[];
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, isAdmin } = useAuth();
  const { shopSettings, foodItems } = useProduct();
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('blinkit_cart');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.warn('localStorage not available', e);
      return [];
    }
  });
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem('blinkit_cart', JSON.stringify(cart));
    } catch (e) {
      console.warn('localStorage not available for setting', e);
    }
  }, [cart]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    const ordersRef = collection(db, 'orders');
    const q = isAdmin 
      ? query(ordersRef, orderBy('createdAt', 'desc'), limit(50))
      : query(ordersRef, where('userId', '==', user.uid), orderBy('createdAt', 'desc'), limit(50));

    const unsub = onSnapshot(q, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Order)));
    });
    return () => unsub();
  }, [user, isAdmin]);

  const addToCart = (item: FoodItem, variant?: FoodVariant, instructions?: string, selectedExtras?: FoodExtra[]) => {
    if (shopSettings && !shopSettings.isOpen) {
      toast.error('Store is currently closed');
      return;
    }
    
    const cartItemId = `${item.id}-${variant?.id || 'default'}`;
    setCart((prev) => {
      // Check total stock across all variants of this product using latest state
      const currentInCart = prev
        .filter((i) => i.id === item.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      if (item.stock !== undefined && item.stock <= currentInCart) {
        setTimeout(() => toast.error('Out of stock', { id: 'cart-toast' }), 0);
        return prev;
      }

      const existing = prev.find(i => `${i.id}-${i.selectedVariant?.id || 'default'}` === cartItemId);
      if (existing) {
        playSound('pop');
        return prev.map(i => `${i.id}-${i.selectedVariant?.id || 'default'}` === cartItemId 
          ? {
              ...i,
              quantity: i.quantity + 1,
              ...(instructions ? { specialInstructions: instructions } : {}),
            }
          : i
        );
      }
      playSound('pop');
      setTimeout(() => toast.success('Added to cart', { id: 'cart-toast', duration: 1200 }), 0);
      return [...prev, { ...item, quantity: 1, selectedVariant: variant, selectedExtras, specialInstructions: instructions }];
    });
  };

  const updateCartItemQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) => {
      return prev.map((i) => {
        const id = `${i.id}-${i.selectedVariant?.id || 'default'}`;
        if (id === cartItemId) {
          const newQty = i.quantity + delta;
          if (delta > 0) {
            const product = foodItems.find(p => p.id === i.id);
            const totalForProduct = prev
              .filter(p => p.id === i.id)
              .reduce((sum, p) => sum + p.quantity, 0);
            if (product && product.stock !== undefined && product.stock < totalForProduct + delta) {
              setTimeout(() => toast.error('No more stock available', { id: 'cart-toast' }), 0);
              return i;
            }
          }
          playSound('pop');
          return { ...i, quantity: newQty };
        }
        return i;
      }).filter(i => i.quantity > 0);
    });
  };

  const removeFromCart = (cartItemId: string) => {
    playSound('pop');
    setCart((prev) => prev.filter(i => `${i.id}-${i.selectedVariant?.id || 'default'}` !== cartItemId));
  };

  const clearCart = () => setCart([]);

  const recommendations = React.useMemo(() => {
    if (foodItems.length === 0) return [];
    
    // If cart is empty, recommend best sellers
    if (cart.length === 0) {
      return foodItems.filter(item => item.isBestSeller).slice(0, 4);
    }

    // Otherwise, recommend items from the same categories as items in the cart
    const cartCategoryIds = new Set(cart.map(item => item.categoryId));
    const cartProductIds = new Set(cart.map(item => item.id));

    const recs = foodItems.filter(item => 
      cartCategoryIds.has(item.categoryId) && !cartProductIds.has(item.id)
    );

    // If not enough from same categories, fill with best sellers
    if (recs.length < 4) {
      const bestSellers = foodItems.filter(item => 
        item.isBestSeller && !cartProductIds.has(item.id) && !recs.find(r => r.id === item.id)
      );
      return [...recs, ...bestSellers].slice(0, 4);
    }

    return recs.slice(0, 4);
  }, [cart, foodItems]);

  const subtotal = cart.reduce((sum, item) => {
    const basePrice = item.selectedVariant ? item.selectedVariant.price : item.price;
    const extrasPrice = (item.selectedExtras || []).reduce((s, e) => s + e.price, 0);
    return sum + (basePrice + extrasPrice) * item.quantity;
  }, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const savings = cart.reduce((sum, item) => {
    const basePrice = item.selectedVariant ? item.selectedVariant.price : item.price;
    const explicitMrp = item.selectedVariant?.mrp;
    if (explicitMrp && explicitMrp > basePrice) {
      return sum + (explicitMrp - basePrice) * item.quantity;
    }
    const discPct = item.selectedVariant?.discountPercentage ?? item.discountPercentage ?? 0;
    if (discPct > 0 && discPct < 100) {
      const originalPrice = Math.round(basePrice / (1 - discPct / 100));
      return sum + Math.max(0, originalPrice - basePrice) * item.quantity;
    }
    return sum;
  }, 0);

  return (
    <CartContext.Provider value={{ 
      cart, addToCart, removeFromCart, updateCartItemQuantity, clearCart, 
      orders, totalItems, subtotal, savings, recommendations 
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};
