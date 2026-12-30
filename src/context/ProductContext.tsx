import React, { createContext, useContext, useState, useEffect } from 'react';
import { collection, onSnapshot, getDocs, doc, setDoc, updateDoc, deleteDoc, query, orderBy, limit } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Category, FoodItem, Banner, Coupon, ShopSettings, Review } from '../types';
import { toast } from 'sonner';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  // If the error message indicates the client is offline or permissions were lost
  // (which happens on logout), don't throw a scary error.
  const errorMessage = error instanceof Error ? error.message : String(error);
  if (
    errorMessage.includes('Insufficient permissions') || 
    errorMessage.includes('permission-denied') ||
    errorMessage.includes('failed-precondition') ||
    !auth.currentUser
  ) {
    console.warn(`Firestore ${operationType} warning on ${path}:`, errorMessage);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  // We don't throw the error, just log it and show a toast if necessary
  // to prevent the whole app from failing to load
  // throw new Error(JSON.stringify(errInfo));
}

interface ProductContextType {
  categories: Category[];
  foodItems: FoodItem[];
  banners: Banner[];
  coupons: Coupon[];
  shops: any[];
  shopSettings: ShopSettings | null;
  reviews: Review[];
  loading: boolean;
  addCoupon: (code: string, discount: number) => Promise<void>;
  bulkDeleteProducts: (productIds: string[]) => Promise<void>;
  updateStock: (productId: string, newStock: number) => Promise<void>;
  isShopClosed: boolean;
  addReview: (productId: string, itemName: string, rating: number, deliveryRating: number, comment: string, orderId: string) => Promise<boolean>;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [shops, setShops] = useState<any[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // Safety timeout: stop loading after 5 seconds if snapshots haven't fired
    const timer = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 5000);

    // Live listeners for small admin-managed storefront collections so admin updates reflect immediately
    const unsubCats = onSnapshot(query(collection(db, 'categories'), limit(50)), (snapshot) => {
      if (!cancelled) {
        setCategories(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Category)));
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'categories'));

    const unsubBanners = onSnapshot(query(collection(db, 'banners'), limit(30)), (snapshot) => {
      if (!cancelled) {
        setBanners(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Banner)));
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'banners'));

    const unsubCoupons = onSnapshot(query(collection(db, 'coupons'), limit(50)), (snapshot) => {
      if (!cancelled) {
        setCoupons(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Coupon)));
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'coupons'));

    getDocs(query(collection(db, 'reviews'), limit(100)))
      .then((snapshot) => {
        if (!cancelled) {
          setReviews(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Review)));
        }
      })
      .catch((error) => handleFirestoreError(error, OperationType.GET, 'reviews'));

    // Keep live listeners for real-time critical collections (shops, products, store settings)
    const unsubShops = onSnapshot(collection(db, 'shops'), (snapshot) => {
      setShops(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'shops');
      } catch (e) {
        console.error('Shops onSnapshot error:', e);
      }
    });

    const unsubFood = onSnapshot(query(collection(db, 'foodItems'), orderBy('name', 'asc')), (snapshot) => {
      setFoodItems(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FoodItem)));
      setLoading(false);
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'foodItems');
      } catch (e) {
        console.error('Food items onSnapshot error:', e);
      }
      setLoading(false);
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'shop'), (snap) => {
      if (snap.exists()) {
        setShopSettings(snap.data() as ShopSettings);
      } else {
        setShopSettings({
          isOpen: true,
          preparationTime: '15 mins',
          deliveryRadius: 5,
          shopAddress: 'Sherghati Hub, City Center',
          shopPhone: '9234999121',
          autoCloseEnabled: false,
          deliveryFeeThreshold: 500,
          baseDeliveryFee: 25,
          handlingFee: 5
        });
      }
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'settings/shop');
      } catch (e) {
        console.error('Settings onSnapshot error:', e);
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubCats();
      unsubBanners();
      unsubCoupons();
      unsubShops();
      unsubFood();
      unsubSettings();
    };
  }, []);

  const addCoupon = async (code: string, discount: number) => {
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);
    const newCoupon: Coupon = {
      id: code,
      code: code,
      discountType: 'percentage',
      discountValue: discount,
      minOrder: 100,
      expiryDate: expiryDate.toISOString(),
      active: true,
      maxUsage: 1,
      usedCount: 0
    };
    try {
      await setDoc(doc(db, 'coupons', code), newCoupon);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `coupons/${code}`);
    }
  };

  const bulkDeleteProducts = async (productIds: string[]) => {
    try {
      const promises = productIds.map(id => deleteDoc(doc(db, 'foodItems', id)));
      await Promise.all(promises);
      toast.success(`Deleted ${productIds.length} products`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'foodItems');
    }
  };

  const updateStock = async (productId: string, newStock: number) => {
    try {
      await updateDoc(doc(db, 'foodItems', productId), {
        stock: Math.max(0, newStock),
        available: newStock > 0,
      });
    } catch (error) {
       handleFirestoreError(error, OperationType.WRITE, `foodItems/${productId}`);
    }
  };

  const isShopClosed = shopSettings ? !shopSettings.isOpen : false;

  const addReview = async (productId: string, itemName: string, rating: number, deliveryRating: number, comment: string, orderId: string) => {
    const reviewId = doc(collection(db, 'reviews')).id;
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        userId: auth.currentUser?.uid,
        userName: auth.currentUser?.displayName || 'Guest',
        productId,
        itemName,
        rating,
        deliveryRating,
        comment,
        orderId,
        createdAt: new Date().toISOString()
      });
      toast.success('Review added successfully');
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
      return false;
    }
  };

  return (
    <ProductContext.Provider value={{ 
      categories, foodItems, banners, coupons, shops, shopSettings, reviews, loading,
      addCoupon, bulkDeleteProducts, updateStock, isShopClosed, addReview
    }}>
      {children}
    </ProductContext.Provider>
  );
};

export const useProduct = () => {
  const context = useContext(ProductContext);
  if (!context) throw new Error('useProduct must be used within ProductProvider');
  return context;
};
