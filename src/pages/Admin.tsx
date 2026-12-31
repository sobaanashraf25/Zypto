import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, orderBy, updateDoc, doc, addDoc, deleteDoc, setDoc, where, getDocs, increment, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Order, OrderStatus, FoodItem, Category, UserProfile, Banner, Coupon, ShopSettings, Shop, UserRole } from '../types';
import { toast } from 'sonner';
import { LayoutDashboard, ShoppingBag, Package, Users, Settings, ChevronRight, CheckCircle2, Search, XCircle, Clock, Truck, Plus, Edit2, Trash2, X, Image as ImageIcon, Shield, Ticket, Monitor, Phone, MessageSquare, Bell, Zap, Store, Check, FileText, MapPin, Minus, PackageCheck, User, ArrowLeft, RefreshCw, Mail, Vote, Download, Upload, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Invoice from '../components/Invoice';
import AdminPolls from '../components/AdminPolls';
import AdminUpdates from '../components/AdminUpdates';
import { LocationPickerModal } from '../components/maps/LocationPickerModal';
import { useAppContext } from '../context/AppContext';
import { formatTime, formatDate, safeGetDate } from '../lib/dateUtils';
import { uploadImageToImgbb } from '../services/imgbbService';
import { sendOrderUpdateEmail, checkEmailServiceHealth, sendTestGmailEmail } from '../services/emailService';
import { normalizeImageUrl, getImageLinkIssue } from '../lib/imageQuality';
import { updateOrderStatusWithInventorySync } from '../lib/inventory';

const AdminImageThumb: React.FC<{ url?: string; className?: string; rounded?: string }> = ({
  url,
  className = 'w-11 h-11',
  rounded = 'rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);
  const normalized = normalizeImageUrl(url);

  useEffect(() => {
    setFailed(false);
  }, [normalized]);

  if (!normalized || failed) {
    return (
      <div
        className={`${className} ${rounded} bg-gray-100 border border-gray-200 flex items-center justify-center flex-shrink-0 ${
          failed ? 'text-red-400 bg-red-50 border-red-200' : 'text-gray-400'
        }`}
        title={failed ? 'Image could not load — check link or upload directly' : 'No image'}
      >
        {failed ? <AlertCircle size={18} /> : <ImageIcon size={18} />}
      </div>
    );
  }

  return (
    <img
      src={normalized}
      alt="Preview"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${rounded} object-cover bg-white border border-gray-200 flex-shrink-0`}
    />
  );
};

const Admin = () => {
  const { isAdmin, loading: appLoading } = useAppContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (!appLoading && !isAdmin) {
      navigate('/login');
    }
  }, [isAdmin, appLoading, navigate]);

  const [activeChatOrderId, setActiveChatOrderId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newChatMessage, setNewChatMessage] = useState('');
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeChatOrderId) {
      setChatMessages([]);
      return;
    }

    const q = query(
      collection(db, 'orders', activeChatOrderId, 'chat'),
      orderBy('timestamp', 'asc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setChatMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsub();
  }, [activeChatOrderId]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatMessage.trim() || !activeChatOrderId) return;

    try {
      const text = newChatMessage;
      setNewChatMessage('');
      await addDoc(collection(db, 'orders', activeChatOrderId, 'chat'), {
        text,
        sender: 'partner', // Admin acts as partner/support
        timestamp: serverTimestamp()
      });
    } catch (error) {
      toast.error('Failed to send message');
    }
  };

  const [orders, setOrders] = useState<Order[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [usersSearchTerm, setUsersSearchTerm] = useState('');
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'menu' | 'users' | 'delivery' | 'categories' | 'banners' | 'coupons' | 'notifications' | 'settings' | 'shops'>('dashboard');
  const [emailHealth, setEmailHealth] = useState<{
    checked: boolean;
    reachable: boolean;
    emailConfigured: boolean;
    senderEmail: string;
  }>({ checked: false, reachable: false, emailConfigured: false, senderEmail: 'letszypto@gmail.com' });
  const [testEmailTo, setTestEmailTo] = useState('letszypto@gmail.com');
  const [isTestingEmail, setIsTestingEmail] = useState(false);

  useEffect(() => {
    if (activeTab === 'settings') {
      checkEmailServiceHealth().then((res) => {
        setEmailHealth({ checked: true, ...res });
      });
    }
  }, [activeTab]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);
  const [isShopMapPickerOpen, setIsShopMapPickerOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);
  const [bulkImportData, setBulkImportData] = useState('');
  const [isResetConfirmModalOpen, setIsResetConfirmModalOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [showAllCoupons, setShowAllCoupons] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [deliveryPartners, setDeliveryPartners] = useState<any[]>([]);
  const [partnerRequests, setPartnerRequests] = useState<UserProfile[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [orderShopFilter, setOrderShopFilter] = useState<string>('all');
  const [editingDeliveryPartner, setEditingDeliveryPartner] = useState<any | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [categoryFormData, setCategoryFormData] = useState({
    name: '',
    image: '',
    subCategories: [] as { id: string, name: string, image: string }[]
  });
  const [bannerFormData, setBannerFormData] = useState({
    title: '',
    subtitle: '',
    image: '',
    link: '',
    active: true,
    type: 'banner' as 'banner' | 'gif' | 'video'
  });
  const [shopFormData, setShopFormData] = useState({
    name: '',
    image: '',
    address: '',
    phone: '',
    username: '',
    password: '',
    email: '',
    rating: 4.5,
    isOpen: true,
    preparationTime: '20-40 mins',
    deliveryRadius: 5,
    active: true,
    location: {
      lat: 24.5850,
      lng: 84.7950
    }
  });
  const [couponFormData, setCouponFormData] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 0,
    minOrder: 0,
    maxUsage: 10,
    expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    active: true
  });
  const [deliveryFormData, setDeliveryFormData] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    vehicleName: '',
    vehicleNumber: '',
    active: true
  });
  const [formData, setFormData] = useState<Partial<FoodItem>>({
    name: '',
    description: '',
    price: 0,
    categoryId: '',
    subCategoryId: '',
    image: '',
    rating: 4.5,
    available: true,
    stock: 1,
    isBestSeller: false,
    shopIds: [],
    variants: [],
    extras: []
  });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isBulkDelete, setIsBulkDelete] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  const [notificationFormData, setNotificationFormData] = useState({
    title: '',
    body: '',
    type: 'info' as 'info' | 'coupon' | 'order'
  });

  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubOrders = onSnapshot(q, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
    });

    const unsubFood = onSnapshot(collection(db, 'foodItems'), (snapshot) => {
      setFoodItems(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodItem)));
    }, (error) => {
      console.error("Food items snapshot error:", error);
    });

    const unsubCats = onSnapshot(collection(db, 'categories'), (snapshot) => {
      setCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category)));
    }, (error) => {
      console.error("Categories snapshot error:", error);
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any as UserProfile)));
    }, (error) => {
      console.error("Users snapshot error:", error);
    });

    const unsubDelivery = onSnapshot(collection(db, 'deliveryPartners'), (snapshot) => {
      setDeliveryPartners(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Delivery partners snapshot error:", error);
    });

    const unsubRequests = onSnapshot(query(collection(db, 'users'), where('deliveryPartnerRequest', '==', 'pending')), (snapshot) => {
      setPartnerRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any as UserProfile)));
    }, (error) => {
      console.error("Partner requests snapshot error:", error);
    });

    const unsubBanners = onSnapshot(collection(db, 'banners'), (snapshot) => {
      setBanners(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Banner)));
    }, (error) => {
      console.error("Banners snapshot error:", error);
    });

    const unsubCoupons = onSnapshot(collection(db, 'coupons'), (snapshot) => {
      setCoupons(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Coupon)));
    }, (error) => {
      console.error("Coupons snapshot error:", error);
    });

    const unsubShops = onSnapshot(collection(db, 'shops'), (snapshot) => {
      setShops(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Shop)));
    }, (error) => {
      console.error("Shops snapshot error:", error);
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'shop'), (doc) => {
      if (doc.exists()) {
        const data = doc.data() as ShopSettings;
        setShopSettings({
          isOpen: data.isOpen ?? true,
          preparationTime: data.preparationTime || '15 mins',
          deliveryRadius: data.deliveryRadius || 5,
          shopAddress: data.shopAddress || '',
          shopPhone: data.shopPhone || '',
          contactEmail: data.contactEmail || 'letszypto@gmail.com',
          emailNotificationsEnabled: data.emailNotificationsEnabled ?? true,
          adminEmail: data.adminEmail || 'letszypto@gmail.com',
          autoCloseEnabled: data.autoCloseEnabled ?? true,
          closeTime: data.closeTime || '22:00',
          closedMessage: data.closedMessage || 'We are not accepting orders right now. Check back later!',
          ...data
        });
      } else {
        setShopSettings({
          isOpen: true,
          preparationTime: '15 mins',
          deliveryRadius: 5,
          shopAddress: 'Sherghati, Bihar, India',
          shopPhone: '9234999121',
          contactEmail: 'letszypto@gmail.com',
          emailNotificationsEnabled: true,
          adminEmail: 'letszypto@gmail.com',
          autoCloseEnabled: true,
          closeTime: '22:00',
          closedMessage: 'We are not accepting orders right now. Check back later!'
        });
      }
    }, (error) => {
      console.error("Settings snapshot error:", error);
      handleFirestoreError(error, OperationType.GET, 'settings/shop');
      // If error, set dummy settings so the page doesn't hang on "Loading..."
      setShopSettings({
        isOpen: true,
        preparationTime: '20-40 mins',
        deliveryRadius: 5,
        shopAddress: 'Sherghati, Bihar, India',
        shopPhone: '9123456789',
        contactEmail: 'letszypto@gmail.com',
        emailNotificationsEnabled: true,
        adminEmail: 'letszypto@gmail.com',
        autoCloseEnabled: true,
        closeTime: '22:00',
        closedMessage: 'Settings failed to load. Check console.'
      } as ShopSettings);
    });

    const unsubNotifications = onSnapshot(query(collection(db, 'notifications'), orderBy('createdAt', 'desc')), (snapshot) => {
      setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubOrders();
      unsubFood();
      unsubCats();
      unsubUsers();
      unsubDelivery();
      unsubRequests();
      unsubBanners();
      unsubCoupons();
      unsubSettings();
      unsubNotifications();
    };
  }, []);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const order = orders.find(o => o.id === orderId);
      
      await updateOrderStatusWithInventorySync(orderId, status);
      
      // Email & shop-owner WhatsApp notification for status update
      const shopOwnerPhone =
        order?.shopPhone ||
        shops.find((s: any) => s.id === order?.shopId)?.phone ||
        shopSettings?.shopPhone ||
        '';
      if (shopSettings?.emailNotificationsEnabled !== false && order && (order.userEmail || order.shopEmail || order.adminEmail || shopOwnerPhone)) {
        sendOrderUpdateEmail(
          order.userEmail || '',
          { ...order, shopPhone: shopOwnerPhone },
          status,
          shopSettings?.shopName || 'Zypto',
          shopSettings?.logoImage
        ).catch(err => {
          console.error('Failed to send status update notification:', err);
        });
      }

      toast.success(`Order status updated to ${status}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const updateUserRole = async (userId: string, role: UserRole, shopId?: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { 
        role,
        ...(shopId ? { shopId } : {})
      });
      toast.success(`User role updated to ${role}`);
    } catch (error) {
      toast.error('Failed to update role');
    }
  };

  const handleRemoveAllExceptAdmin = async () => {
    if (!window.confirm("Are you SURE? This will permanently delete ALL users except ashrafsobaan@gmail.com!")) return;
    try {
      let count = 0;
      for (const u of users) {
        if (u.email?.toLowerCase().trim() !== 'ashrafsobaan@gmail.com') {
          await deleteDoc(doc(db, 'users', u.uid));
          count++;
        }
      }
      toast.success(`Deleted ${count} users successfully.`);
    } catch (error) {
      toast.error('Failed to delete some users.');
      console.error(error);
    }
  };

  const handleRemoveNonGmail = async () => {
    if (!window.confirm("This will permanently delete ALL users who don't have a @gmail.com address (including NO EMAIL users). Continue?")) return;
    try {
      let count = 0;
      for (const u of users) {
        const email = u.email?.toLowerCase().trim() || '';
        if (!email.endsWith('@gmail.com')) {
          await deleteDoc(doc(db, 'users', u.uid));
          count++;
        }
      }
      toast.success(`Deleted ${count} non-gmail users successfully.`);
    } catch (error) {
      toast.error('Failed to delete some non-gmail users.');
      console.error(error);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const normalizedMainImage = normalizeImageUrl(formData.image);
      const mainImageIssue = getImageLinkIssue(formData.image);
      if (mainImageIssue) {
        toast.error(mainImageIssue);
        return;
      }

      const normalizedGallery = (formData.images || [])
        .map((img) => normalizeImageUrl(img))
        .filter((img) => Boolean(img));
      const badGalleryLink = normalizedGallery.find((img) => Boolean(getImageLinkIssue(img)));
      if (badGalleryLink) {
        toast.error(getImageLinkIssue(badGalleryLink) || 'Invalid gallery image URL');
        return;
      }

      const finalData = {
        ...formData,
        image: normalizedMainImage,
        images: normalizedGallery,
        available: formData.stock !== undefined ? formData.stock > 0 : formData.available,
        variants: formData.variants || [],
        extras: formData.extras || []
      };

      if (editingItem) {
        await updateDoc(doc(db, 'foodItems', editingItem.id), finalData);
        toast.success('Product updated');
      } else {
        await addDoc(collection(db, 'foodItems'), { 
          ...finalData, 
          rating: 4.5
        });
        toast.success('Product added');
      }
      setIsModalOpen(false);
      setEditingItem(null);
      setFormData({ 
        name: '', 
        description: '', 
        price: 0, 
        categoryId: '', 
        subCategoryId: '', 
        image: '', 
        available: true, 
        stock: 1,
        variants: [], 
        extras: [], 
        shopIds: [], 
        isBestSeller: false 
      });
    } catch (error) {
      toast.error('Failed to save product');
    }
  };

  const handleSaveNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // 1. Save to database history
      await addDoc(collection(db, 'notifications'), {
        ...notificationFormData,
        createdAt: new Date().toISOString(),
        read: false
      });

      // 2. Add to local push_notifications to trigger web fallback in App.tsx
      await addDoc(collection(db, 'push_notifications'), {
        title: notificationFormData.title,
        message: notificationFormData.body,
        type: notificationFormData.type,
        createdAt: new Date().toISOString()
      });

      // 3. Send actual push notification via Cloud Function
      try {
        const { httpsCallable, getFunctions } = await import('firebase/functions');
        const { db } = await import('../firebase');
        
        // Fetch all users to get their FCM tokens
        const usersSnap = await getDocs(collection(db, 'users'));
        const tokens: string[] = [];
        usersSnap.docs.forEach(doc => {
          const fcmToken = doc.data().fcmToken;
          if (fcmToken) {
            tokens.push(fcmToken);
          }
        });

        if (tokens.length > 0) {
          const functionsObj = getFunctions(db.app);
          const sendPush = httpsCallable(functionsObj, 'sendPushNotification');
          await sendPush({
            tokens,
            title: notificationFormData.title,
            body: notificationFormData.body,
            payload: { type: notificationFormData.type }
          });
          toast.success(`Notification deployed to ${tokens.length} devices!`);
        } else {
          toast.success('Notification deployed across all platforms.');
        }
      } catch (cloudFnError: any) {
        if (cloudFnError?.message !== 'internal') {
          console.error('Error sending via cloud function:', cloudFnError);
        }
        toast.success('Notification deployed selectively.');
      }

      setIsNotificationModalOpen(false);
      setNotificationFormData({ title: '', body: '', type: 'info' });
    } catch (error) {
      toast.error('Failed to send notification');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedProducts.length === 0) return;
    setIsBulkDelete(true);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      if (isBulkDelete) {
        const promises = selectedProducts.map(id => 
          deleteDoc(doc(db, 'foodItems', id)).catch(err => handleFirestoreError(err, OperationType.DELETE, `foodItems/${id}`))
        );
        await Promise.all(promises);
        toast.success(`Deleted ${selectedProducts.length} products`);
        setSelectedProducts([]);
        setIsBulkDelete(false);
      } else if (itemToDelete) {
        if (activeTab === 'menu') {
          await deleteDoc(doc(db, 'foodItems', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `foodItems/${itemToDelete}`));
          toast.success('Product deleted');
        } else if (activeTab === 'categories') {
          await deleteDoc(doc(db, 'categories', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `categories/${itemToDelete}`));
          toast.success('Category deleted');
        } else if (activeTab === 'banners') {
          await deleteDoc(doc(db, 'banners', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `banners/${itemToDelete}`));
          toast.success('Banner deleted');
        } else if (activeTab === 'coupons') {
          await deleteDoc(doc(db, 'coupons', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `coupons/${itemToDelete}`));
          toast.success('Coupon deleted');
        } else if (activeTab === 'delivery') {
          await deleteDoc(doc(db, 'deliveryPartners', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `deliveryPartners/${itemToDelete}`));
          toast.success('Partner deleted');
        } else if (activeTab === 'notifications') {
          await deleteDoc(doc(db, 'notifications', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `notifications/${itemToDelete}`));
          toast.success('Notification deleted');
        } else if (activeTab === 'shops') {
          await deleteDoc(doc(db, 'shops', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `shops/${itemToDelete}`));
          toast.success('Shop deleted');
        } else if (activeTab === 'orders') {
          await deleteDoc(doc(db, 'orders', itemToDelete)).catch(err => handleFirestoreError(err, OperationType.DELETE, `orders/${itemToDelete}`));
          toast.success('Order deleted');
        }
      }
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete');
    }
  };

  const approvePartnerRequest = async (user: UserProfile) => {
    try {
      // Clean phone number: keep only digits
      const cleanPhone = (user.phone || '').trim().replace(/\D/g, '');

      // Create delivery partner document
      const partnerId = doc(collection(db, 'deliveryPartners')).id;
      await setDoc(doc(db, 'deliveryPartners', partnerId), {
        id: partnerId,
        name: user.name,
        phone: cleanPhone,
        password: Math.random().toString(36).slice(-6), // Generate random password
        active: true,
        isAvailable: true,
        createdAt: new Date().toISOString(),
        role: 'delivery'
      });

      // Update user role
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'delivery',
        deliveryPartnerRequest: 'approved'
      });

      toast.success(`Request approved! Password generated for ${user.name}`);
    } catch (error) {
      toast.error('Failed to approve request');
    }
  };

  const rejectPartnerRequest = async (userId: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        deliveryPartnerRequest: 'rejected'
      });
      toast.success('Request rejected');
    } catch (error) {
      toast.error('Failed to reject request');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const normalizedCatImg = normalizeImageUrl(categoryFormData.image);
      const catImgIssue = getImageLinkIssue(categoryFormData.image);
      if (catImgIssue) {
        toast.error(catImgIssue);
        return;
      }
      const normalizedSubs = (categoryFormData.subCategories || []).map((sub) => ({
        ...sub,
        image: normalizeImageUrl(sub.image),
      }));
      const badSub = normalizedSubs.find((s) => s.image && getImageLinkIssue(s.image));
      if (badSub) {
        toast.error(getImageLinkIssue(badSub.image) || 'Invalid sub-category image URL');
        return;
      }

      const payload = {
        ...categoryFormData,
        image: normalizedCatImg,
        subCategories: normalizedSubs,
      };
      if (editingCategory) {
        await updateDoc(doc(db, 'categories', editingCategory.id), payload);
        toast.success('Category updated');
      } else {
        await addDoc(collection(db, 'categories'), payload);
        toast.success('Category added');
      }
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
      setCategoryFormData({ name: '', image: '', subCategories: [] });
    } catch (error) {
      toast.error('Failed to save category');
    }
  };

  const handleSaveDeliveryPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Clean phone number: keep only digits
      const cleanedFormData = {
        ...deliveryFormData,
        phone: deliveryFormData.phone.trim().replace(/\D/g, '')
      };

      if (editingDeliveryPartner) {
        await updateDoc(doc(db, 'deliveryPartners', editingDeliveryPartner.id), {
          ...cleanedFormData,
          updatedAt: new Date().toISOString()
        });
        toast.success('Delivery partner updated');
      } else {
        await addDoc(collection(db, 'deliveryPartners'), {
          ...cleanedFormData,
          isAvailable: true,
          role: 'delivery',
          createdAt: new Date().toISOString()
        });
        
        if (cleanedFormData.email && cleanedFormData.email.includes('@')) {
          const uQuery = query(collection(db, 'users'), where('email', '==', cleanedFormData.email.trim()));
          const uSnap = await getDocs(uQuery);
          uSnap.forEach(async (uDoc) => {
            await updateDoc(doc(db, 'users', uDoc.id), { role: 'delivery' });
            await addDoc(collection(db, 'notifications'), {
              userId: uDoc.id,
              title: 'Delivery Partner Access',
              body: `You are now a delivery partner for ${cleanedFormData.name}.`,
              type: 'info',
              createdAt: new Date().toISOString()
            });
          });
        }
        
        toast.success('Delivery partner added');
      }
      setIsDeliveryModalOpen(false);
      setEditingDeliveryPartner(null);
      setDeliveryFormData({ name: '', phone: '', email: '', password: '', vehicleName: '', vehicleNumber: '', active: true });
    } catch (error) {
      toast.error('Failed to save delivery partner');
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const normalizedBannerImg = normalizeImageUrl(bannerFormData.image);
      if (bannerFormData.type !== 'video') {
        const bannerIssue = getImageLinkIssue(bannerFormData.image);
        if (bannerIssue) {
          toast.error(bannerIssue);
          return;
        }
      }
      const payload = { ...bannerFormData, image: normalizedBannerImg };
      if (editingBanner) {
        await updateDoc(doc(db, 'banners', editingBanner.id), payload);
        toast.success('Banner updated');
      } else {
        await addDoc(collection(db, 'banners'), payload);
        toast.success('Banner added');
      }
      setIsBannerModalOpen(false);
      setEditingBanner(null);
      setBannerFormData({ title: '', subtitle: '', image: '', link: '', active: true, type: 'banner' });
    } catch (error) {
      toast.error('Failed to save banner');
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCoupon) {
        await updateDoc(doc(db, 'coupons', editingCoupon.id), couponFormData);
        toast.success('Coupon updated');
      } else {
        await addDoc(collection(db, 'coupons'), { ...couponFormData, usedCount: 0 });
        toast.success('Coupon added');
      }
      setIsCouponModalOpen(false);
      setEditingCoupon(null);
      setCouponFormData({ code: '', discountType: 'percentage', discountValue: 0, minOrder: 0, maxUsage: 10, expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], active: true });
    } catch (error) {
      toast.error('Failed to save coupon');
    }
  };

  const handleUpdateSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!shopSettings) return;
    try {
      await setDoc(doc(db, 'settings', 'shop'), shopSettings);
      toast.success('Shop settings updated');
    } catch (error) {
      toast.error('Failed to update settings');
    }
  };

  const handleBulkImport = async () => {
    try {
      const data = JSON.parse(bulkImportData);
      if (!Array.isArray(data)) throw new Error('Input must be a JSON array');
      
      let count = 0;
      for (const item of data) {
        // Basic validation and mapping
        const product = {
          ...item,
          rating: item.rating || 4.5,
          available: item.available ?? true,
          stock: item.stock ?? 100,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'foodItems'), product);
        count++;
      }
      toast.success(`Successfully imported ${count} products`);
      setIsBulkImportModalOpen(false);
      setBulkImportData('');
    } catch (error) {
      toast.error('Invalid JSON format or Import Error');
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const shopData = {
        ...shopFormData,
        username: (shopFormData.username || shopFormData.name.toLowerCase().replace(/\s+/g, '_')).trim(),
        password: (shopFormData.password || '123456').trim(),
        rating: Number(shopFormData.rating || 4.5),
        deliveryRadius: Number(shopFormData.deliveryRadius || 5),
        location: {
          lat: Number(shopFormData.location?.lat || 24.5850),
          lng: Number(shopFormData.location?.lng || 84.7950)
        },
        updatedAt: new Date().toISOString()
      };

      if (editingShop) {
        await updateDoc(doc(db, 'shops', editingShop.id), shopData);
        toast.success('Shop updated successfully');
      } else {
        const shopId = doc(collection(db, 'shops')).id;
        await setDoc(doc(db, 'shops', shopId), { 
          ...shopData, 
          id: shopId, 
          createdAt: new Date().toISOString() 
        });
        
        // Notify user if email matches
        if (shopData.username && shopData.username.includes('@')) {
          const uQuery = query(collection(db, 'users'), where('email', '==', shopData.username));
          const uSnap = await getDocs(uQuery);
          uSnap.forEach(async (uDoc) => {
            await updateDoc(doc(db, 'users', uDoc.id), { role: 'shop', shopId });
            await addDoc(collection(db, 'notifications'), {
              userId: uDoc.id,
              title: 'Store Access Granted',
              body: `You have been assigned as a manager for ${shopData.name}.`,
              type: 'info',
              createdAt: new Date().toISOString()
            });
          });
        }
        toast.success('New shop added with login access');
      }
      setIsShopModalOpen(false);
      setEditingShop(null);
      setShopFormData({ name: '', image: '', address: '', phone: '', username: '', password: '', email: '', rating: 4.5, isOpen: true, preparationTime: '20-40 mins', deliveryRadius: 5, active: true, location: { lat: 24.5850, lng: 84.7950 } });
    } catch (error) {
      toast.error('Failed to save shop');
    }
  };

  const exportOrdersToCSV = () => {
    if (orders.length === 0) {
      toast.error('No orders to export');
      return;
    }

    const headers = ['Order ID', 'Date', 'Customer', 'Phone', 'Address', 'Items', 'Subtotal', 'Delivery Fee', 'Discount', 'Total', 'Status', 'Payment Method', 'Payment ID', 'Shop ID', 'Invoice Link'];
    const csvRows = [headers.join(',')];

    orders.forEach(order => {
      const items = order.items.map(i => `${i.quantity}x ${i.name} (${i.selectedVariant?.name || 'Regular'})${i.specialInstructions ? ' [Note: ' + i.specialInstructions + ']' : ''}`).join('; ');
      const invoiceUrl = `${window.location.origin}/invoice/${order.id}`;
      const row = [
        order.id,
        formatDate(order.createdAt) + ' ' + formatTime(order.createdAt),
        order.userName || 'N/A',
        order.userPhone || 'N/A',
        `"${order.address || 'N/A'}"`,
        `"${items}"`,
        order.subtotal || 0,
        order.deliveryFee || 0,
        order.discount || 0,
        order.total,
        order.status,
        order.paymentMethod,
        order.paymentId || 'N/A',
        order.shopId || 'N/A',
        invoiceUrl
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `orders_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Orders exported to CSV');
  };

  const handleResetOrders = async () => {
    try {
      const deletePromises = orders.map(order => 
        deleteDoc(doc(db, 'orders', order.id)).catch(err => handleFirestoreError(err, OperationType.DELETE, `orders/${order.id}`))
      );
      await Promise.all(deletePromises);
      toast.success('All orders have been deleted');
      setIsResetConfirmModalOpen(false);
    } catch (error) {
      console.error(error);
      toast.error('Failed to reset orders. Check console for details.');
    }
  };

  const handleResetAllCoupons = async () => {
    if (!confirm('Are you sure? This will delete all coupons and reset usage history for all users.')) return;
    try {
      // 1. Delete all coupons
      const couponPromises = coupons.map(c => deleteDoc(doc(db, 'coupons', c.id)));
      
      // 2. Clear usedCoupons and rewards for all users
      const userPromises = users.map(u => updateDoc(doc(db, 'users', u.uid), { 
        usedCoupons: [],
        rewards: [] 
      }));
      
      await Promise.all([...couponPromises, ...userPromises]);
      toast.success('All coupons and user histories have been cleared');
    } catch (error) {
      toast.error('Failed to reset coupons');
    }
  };

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [isUploadingProductImg, setIsUploadingProductImg] = useState(false);
  const [isUploadingCategoryImg, setIsUploadingCategoryImg] = useState(false);
  const [logoImageLoaded, setLogoImageLoaded] = useState(true);

  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingBanner(true);
      const url = await uploadImageToImgbb(file);
      setBannerFormData({ ...bannerFormData, image: url });
      toast.success('Image uploaded successfully');
    } catch (error: any) {
      console.error('Banner upload error:', error);
      toast.error(`Upload failed: ${error.message || 'Unknown error'}`);
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, galleryIdx?: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      setIsUploadingProductImg(true);
      const url = await uploadImageToImgbb(file);
      if (typeof galleryIdx === 'number') {
        const nextImages = [...(formData.images || [])];
        nextImages[galleryIdx] = url;
        setFormData({ ...formData, images: nextImages });
      } else {
        setFormData({ ...formData, image: url });
      }
      toast.success('Product image uploaded');
    } catch (error: any) {
      toast.error(`Upload failed: ${error.message || 'Could not upload image'}`);
    } finally {
      setIsUploadingProductImg(false);
    }
  };

  const handleCategoryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, subIdx?: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      setIsUploadingCategoryImg(true);
      const url = await uploadImageToImgbb(file);
      if (typeof subIdx === 'number') {
        const newSubs = [...(categoryFormData.subCategories || [])];
        newSubs[subIdx] = { ...newSubs[subIdx], image: url };
        setCategoryFormData({ ...categoryFormData, subCategories: newSubs });
      } else {
        setCategoryFormData({ ...categoryFormData, image: url });
      }
      toast.success('Category image uploaded');
    } catch (error: any) {
      toast.error(`Upload failed: ${error.message || 'Could not upload image'}`);
    } finally {
      setIsUploadingCategoryImg(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !shopSettings) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be less than 2MB');
      return;
    }

    try {
      setIsUploadingLogo(true);
      setLogoImageLoaded(false);
      const url = await uploadImageToImgbb(file);
      
      const newSettings = { ...shopSettings, logoImage: url };
      try {
        await setDoc(doc(db, 'settings', 'shop'), newSettings);
      } catch (firestoreError) {
        handleFirestoreError(firestoreError, OperationType.WRITE, 'settings/shop');
      }
      
      setShopSettings(newSettings);
      toast.success('Logo updated successfully');
    } catch (error: any) {
      console.error('Logo upload error:', error);
      toast.error(`Upload failed: ${error.message || 'Unknown error'}`);
      setLogoImageLoaded(true); // Stop waiting if it failed
    } finally {
      setIsUploadingLogo(false);
    }
  };



  const sendCouponNotification = async (coupon: Coupon) => {
    try {
      await addDoc(collection(db, 'notifications'), {
        title: 'New Coupon Available!',
        body: `Use code ${coupon.code} to get ${coupon.discountValue}${coupon.discountType === 'percentage' ? '%' : ' OFF'}!`,
        type: 'coupon',
        couponCode: coupon.code,
        createdAt: new Date().toISOString(),
        read: false
      });
      toast.success('Notification sent to all users!');
    } catch (error) {
      toast.error('Failed to send notification');
    }
  };

  const toggleDeliveryPartnerStatus = async (id: string, active: boolean) => {
    try {
      await updateDoc(doc(db, 'deliveryPartners', id), { active });
      toast.success(`Partner ${active ? 'activated' : 'deactivated'}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const toggleShopStatus = async () => {
    if (!shopSettings) return;
    const newStatus = !shopSettings.isOpen;
    try {
      await setDoc(doc(db, 'settings', 'shop'), { ...shopSettings, isOpen: newStatus });
      setShopSettings({ ...shopSettings, isOpen: newStatus });
      toast.success(`Shop is now ${newStatus ? 'Open' : 'Closed'}`);
    } catch (error) {
      toast.error('Failed to update shop status');
    }
  };

  const toggleProductAvailability = async (id: string, available: boolean) => {
    try {
      await updateDoc(doc(db, 'foodItems', id), { available });
      toast.success(`Product ${available ? 'available' : 'unavailable'}`);
    } catch (error) {
      toast.error('Failed to update availability');
    }
  };

  const filteredOrders = React.useMemo(() => {
    return orderShopFilter === 'all' 
      ? orders 
      : orders.filter(o => o.shopId === orderShopFilter);
  }, [orders, orderShopFilter]);

  const stats = React.useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayOrders = filteredOrders.filter(o => new Date(o.createdAt).getTime() >= today.getTime() && !['cancelled', 'declined'].includes(o.status));

    const todayProductRevenue = todayOrders.reduce((acc, order) => {
      // only count item price * quantity (excluding tax, delivery, tips, platform fees)
      return acc + order.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }, 0);

    const totalRevenue = filteredOrders.reduce((acc, o) => acc + o.total, 0);
    const aov = filteredOrders.length > 0 ? (totalRevenue / filteredOrders.length).toFixed(2) : '0.00';

    return {
      totalOrders: filteredOrders.length,
      revenue: totalRevenue,
      aov,
      todayProductRevenue,
      activeOrders: filteredOrders.filter(o => !['delivered', 'cancelled', 'declined'].includes(o.status)).length,
      pendingOrders: filteredOrders.filter(o => o.status === 'pending').length,
    };
  }, [filteredOrders]);

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* Admin Header */}
      <div className="bg-white border-b-2 border-primary/20 shadow-sm sticky top-0 z-[100]">
        <div className="max-w-md mx-auto px-6 py-6 transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="flex flex-col">
              <h1 className="text-2xl font-black text-gray-900 leading-tight tracking-tighter uppercase italic">Zypto ADMIN</h1>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <span className="text-[10px] font-black text-accent uppercase tracking-widest tracking-tighter">Operational • LIVE</span>
              </div>
            </div>
            <img
              src="/zypto-logo.png"
              alt="Zypto"
              className="w-12 h-12 rounded-full object-contain shadow-md"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2">
            {[
              { id: 'dashboard', label: 'DASHBOARD', icon: LayoutDashboard },
              { id: 'orders', label: 'ORDERS', icon: ShoppingBag, badge: stats.pendingOrders },
              { id: 'menu', label: 'INVENTORY', icon: Package },
              { id: 'categories', label: 'CATS', icon: ChevronRight },
              { id: 'users', label: 'USERS', icon: Users },
              { id: 'delivery', label: 'PARTNERS', icon: Truck },
              { id: 'banners', label: 'ADS', icon: Monitor },
              { id: 'coupons', label: 'COUPONS', icon: Ticket },
              { id: 'notifications', label: 'ALERTS', icon: Bell },
              { id: 'polls', label: 'POLLS', icon: Vote },
              { id: 'updates', label: 'UPDATES', icon: Download },
              { id: 'settings', label: 'STORE', icon: Settings },
              { id: 'shops', label: 'SHOPS', icon: Store },
            ].map((tab) => (
              <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black transition-all flex-shrink-0 relative border-2 ${
                  activeTab === tab.id 
                    ? 'bg-accent text-white border-accent shadow-lg shadow-accent/20' 
                    : 'bg-white text-gray-400 border-gray-100 hover:border-primary/30'
                }`}
              >
                <tab.icon size={14} strokeWidth={3} />
                {tab.label}
                {tab.badge && tab.badge > 0 && (
                  <span className="absolute -top-2 -right-1 bg-red-600 text-white text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white shadow-md">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4">
        {activeTab === 'dashboard' && (
          <div className="space-y-4">
            {/* Quick Shop Toggle */}
            {shopSettings && (
              <div className={`p-6 rounded-3xl shadow-lg transition-all border-2 ${shopSettings.isOpen ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${shopSettings.isOpen ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                      {shopSettings.isOpen ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                    </div>
                    <div>
                      <h3 className={`text-lg font-black ${shopSettings.isOpen ? 'text-green-900' : 'text-red-900'}`}>
                        Shop is {shopSettings.isOpen ? 'OPEN' : 'CLOSED'}
                      </h3>
                      <p className={`text-xs font-bold ${shopSettings.isOpen ? 'text-green-600' : 'text-red-600'}`}>
                        {shopSettings.isOpen ? 'Accepting orders from customers' : 'Customers cannot place orders'}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={toggleShopStatus}
                    className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 ${
                      shopSettings.isOpen 
                        ? 'bg-red-600 text-white shadow-red-200' 
                        : 'bg-green-600 text-white shadow-green-200'
                    }`}
                  >
                    {shopSettings.isOpen ? 'CLOSE SHOP' : 'OPEN SHOP'}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 bg-gradient-to-r from-primary/10 to-primary/5 p-4 rounded-2xl shadow-sm border border-primary/20">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Today's Product Sales (No Charges)</span>
                    <h3 className="text-2xl font-black text-gray-900 mt-1">₹{stats.todayProductRevenue.toLocaleString()}</h3>
                  </div>
                  <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                    <ShoppingBag size={24} />
                  </div>
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Overall Revenue</span>
                <h3 className="text-xl font-black text-gray-900 mt-1">₹{stats.revenue.toLocaleString()}</h3>
              </div>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Orders</span>
                <h3 className="text-xl font-black text-gray-900 mt-1">{stats.totalOrders}</h3>
              </div>
              <div className="col-span-2 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-2xl shadow-sm border border-indigo-100/50">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Average Order Value (AOV)</span>
                    <h3 className="text-xl font-black text-indigo-900 mt-1">₹{stats.aov}</h3>
                  </div>
                  <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600">
                    <Monitor size={20} />
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h2 className="text-sm font-black text-gray-800 uppercase tracking-widest mb-4">Live Status</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600"><Clock size={18} /></div>
                    <span className="text-sm font-bold text-gray-700">Pending</span>
                  </div>
                  <span className="text-sm font-black text-orange-600">{stats.pendingOrders}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600"><Truck size={18} /></div>
                    <span className="text-sm font-bold text-gray-700">Active</span>
                  </div>
                  <span className="text-sm font-black text-blue-600">{stats.activeOrders}</span>
                </div>
              </div>

              <div className="pt-6 border-t border-gray-100">
                <h3 className="text-sm font-black text-red-600 uppercase tracking-widest mb-4">Danger Zone</h3>
                <button 
                  onClick={() => setIsResetConfirmModalOpen(true)}
                  className="w-full bg-red-50 text-red-600 py-4 rounded-2xl font-black text-xs uppercase tracking-widest border border-red-100 active:bg-red-100 transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> Reset All Orders
                </button>
                <p className="text-[10px] text-gray-400 mt-3 text-center font-bold uppercase tracking-widest">
                  This will permanently delete all order history. This action cannot be undone.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 mb-2">
              <div className="flex gap-2">
                <select
                  value={orderShopFilter}
                  onChange={(e) => setOrderShopFilter(e.target.value)}
                  className="flex-[2] bg-white border border-gray-100 text-gray-700 py-3 px-4 rounded-2xl text-[10px] font-black uppercase tracking-widest outline-none shadow-sm"
                >
                  <option value="all">All Shops</option>
                  {shops.map(shop => (
                    <option key={shop.id} value={shop.id}>{shop.name}</option>
                  ))}
                </select>
                <button 
                  onClick={exportOrdersToCSV}
                  className="flex-1 bg-white border border-gray-100 text-gray-700 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center shadow-sm active:scale-95 transition-all"
                >
                  <Monitor size={14} className="mr-1" /> Export
                </button>
                <button 
                  onClick={() => setIsResetConfirmModalOpen(true)}
                  className="flex-1 bg-red-50 border border-red-100 text-red-600 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center shadow-sm active:scale-95 transition-all"
                >
                  <Trash2 size={14} className="mr-1" /> Reset
                </button>
              </div>
            </div>
            {filteredOrders.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center text-gray-500 font-bold text-sm">
                No orders found for the selected shop.
              </div>
            )}
            {filteredOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">#{order.id.slice(-6).toUpperCase()} • {formatDate(order.createdAt)} {formatTime(order.createdAt)}</span>
                    <span className="text-sm font-black text-gray-900">₹{order.total} • {order.items.length} Items</span>
                    <span className="mt-1 inline-flex w-fit px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-gray-100 text-gray-600">
                      {order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod || 'COD'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                      order.status === 'pending' ? 'bg-orange-100 text-orange-600' :
                      order.status === 'delivered' ? 'bg-green-100 text-green-600' :
                      order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                      order.status === 'accepted' ? 'bg-blue-100 text-blue-600' :
                      order.status === 'preparing' ? 'bg-yellow-100 text-yellow-600' :
                      order.status === 'packed' ? 'bg-purple-100 text-purple-600' :
                      order.status === 'at-store' ? 'bg-indigo-100 text-indigo-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {order.status}
                    </div>
                    <button 
                      onClick={() => {
                        setItemToDelete(order.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete Order"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 mb-4">
                  <button 
                    onClick={() => setSelectedOrderForInvoice(order)}
                    className="flex-1 bg-gray-50 border border-gray-100 text-gray-700 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <FileText size={14} /> View Invoice
                  </button>
                  <button 
                    onClick={() => navigate(`/orders/${order.id}`)}
                    className="flex-1 bg-gray-50 border border-gray-100 text-gray-700 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <Monitor size={14} /> Track Live
                  </button>
                  <button 
                    onClick={() => setActiveChatOrderId(order.id)}
                    className="flex-1 bg-primary/10 border border-primary/20 text-primary py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <MessageSquare size={14} /> Chat
                  </button>
                </div>

                <div className="space-y-2 mb-4 border-t border-gray-50 pt-4 mt-2">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex flex-col gap-1 border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-gray-800">
                          {item.quantity} x {item.name}
                          {item.selectedVariant && <span className="text-primary ml-1">({item.selectedVariant.name})</span>}
                        </span>
                        <span className="font-black text-gray-900">₹{((item.selectedVariant ? item.selectedVariant.price : item.price) + (item.selectedExtras?.reduce((s, e) => s + e.price, 0) || 0)) * item.quantity}</span>
                      </div>
                      {item.specialInstructions && (
                        <div className="flex items-start gap-1.5 text-[10px] text-orange-600 bg-orange-50 p-2 rounded-lg border border-orange-100">
                          <MessageSquare size={10} className="mt-0.5 flex-shrink-0" />
                          <span className="font-bold uppercase tracking-tight">Request: {item.specialInstructions}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-3">
                  {order.deliveryPartnerName && (
                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 mb-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-primary uppercase tracking-widest">Assigned Partner</span>
                        <a href={`tel:${order.deliveryPartnerPhone}`} className="text-primary"><Phone size={14} /></a>
                      </div>
                      <p className="text-xs font-bold text-gray-800 mt-1">{order.deliveryPartnerName}</p>
                      <p className="text-[10px] text-gray-500">{order.deliveryPartnerPhone}</p>
                    </div>
                  )}

                  {order.status === 'pending' && (
                    <div className="flex gap-2">
                      <button 
                        onClick={() => updateOrderStatus(order.id, 'accepted')}
                        className="flex-1 bg-green-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                      >
                        <CheckCircle2 size={14} /> Accept
                      </button>
                      <button 
                        onClick={() => updateOrderStatus(order.id, 'cancelled')}
                        className="flex-1 bg-red-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    </div>
                  )}
                  
                  {order.status === 'accepted' && (
                    <button 
                      onClick={() => updateOrderStatus(order.id, 'preparing')}
                      className="w-full bg-blue-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                    >
                      <Package size={14} /> Mark Preparing
                    </button>
                  )}

                  {order.status === 'preparing' && (
                    <button 
                      onClick={() => updateOrderStatus(order.id, 'packed')}
                      className="w-full bg-indigo-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                    >
                      <PackageCheck size={14} /> Mark Packed
                    </button>
                  )}

                  {order.status === 'packed' && (
                    <button 
                      onClick={() => updateOrderStatus(order.id, 'at-store')}
                      className="w-full bg-purple-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                    >
                      <Store size={14} /> Mark At-Store
                    </button>
                  )}

                  {order.status === 'out-for-delivery' && (
                    <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-100">
                      <div className="flex items-center gap-2">
                        <Shield size={16} className="text-primary" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Emergency OTP Override</span>
                      </div>
                      <div className="flex gap-2">
                        <input 
                          type="tel"
                          placeholder="4-DIGIT OTP"
                          value={otpInputs[order.id] || ''}
                          onChange={(e) => setOtpInputs({ ...otpInputs, [order.id]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                          className="flex-1 bg-white border border-gray-200 rounded-xl px-4 py-2 font-black text-xs tracking-[0.2em] outline-none focus:border-primary"
                        />
                        <button 
                          onClick={() => {
                            const expectedOtp = order.otp || order.id.replace(/\D/g, '').slice(-4) || '1234';
                            if (otpInputs[order.id] === expectedOtp) {
                              updateOrderStatus(order.id, 'delivered');
                              setOtpInputs({ ...otpInputs, [order.id]: '' });
                            } else {
                              toast.error('Invalid OTP');
                            }
                          }}
                          className="bg-green-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform"
                        >
                          Complete
                        </button>
                      </div>
                      <p className="text-[8px] text-gray-400 font-bold uppercase text-center italic">Customer's OTP: {order.otp || 'N/A'}</p>
                    </div>
                  )}

                  {['accepted', 'preparing', 'packed', 'at-store'].includes(order.status) && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Assign Partner</label>
                      </div>
                      <select 
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
                        value={order.deliveryPartnerId || ''}
                        onChange={async (e) => {
                          const partnerId = e.target.value;
                          const partner = deliveryPartners.find(p => p.id === partnerId);
                          if (partnerId) {
                            await updateDoc(doc(db, 'orders', order.id), { 
                              deliveryPartnerId: partnerId,
                              deliveryPartnerName: partner.name,
                              deliveryPartnerPhone: partner.phone
                            });
                            toast.success(`Partner ${partner.name} assigned`);
                          }
                        }}
                      >
                        <option value="">Select Partner</option>
                        {deliveryPartners.filter(p => p.active).map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <button 
                        disabled={!order.deliveryPartnerId}
                        onClick={() => updateOrderStatus(order.id, 'out-for-delivery')}
                        className="w-full bg-orange-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform disabled:opacity-50"
                      >
                        <Truck size={14} /> Out for Delivery
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'menu' && (
          <div className="space-y-4">
            <div className="flex gap-2 items-center">
              <div className="flex items-center gap-2 bg-white px-4 py-3 rounded-2xl border border-gray-100 shadow-sm">
                <input 
                  type="checkbox"
                  checked={selectedProducts.length === foodItems.length && foodItems.length > 0}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedProducts(foodItems.map(i => i.id));
                    } else {
                      setSelectedProducts([]);
                    }
                  }}
                  className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Select All</span>
              </div>
              <div className="flex gap-2 mb-6">
                <button 
                  onClick={() => {
                    setEditingItem(null);
                    setFormData({ 
                      name: '', 
                      description: '', 
                      price: 0, 
                      categoryId: '', 
                      subCategoryId: '', 
                      image: '', 
                      available: true, 
                      stock: 1,
                      isBestSeller: false, 
                      shopIds: [], 
                      variants: [], 
                      extras: [] 
                    });
                    setIsModalOpen(true);
                  }}
                  className="flex-1 bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  <Plus size={20} /> Add Product
                </button>
                <button 
                  onClick={() => setIsBulkImportModalOpen(true)}
                  className="bg-white border border-gray-100 text-gray-700 px-6 rounded-2xl font-black text-xs uppercase tracking-widest shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  <FileText size={18} /> Import
                </button>
                {selectedProducts.length > 0 && (
                  <button 
                    onClick={handleBulkDelete}
                    className="bg-red-600 text-white px-6 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                  >
                    <Trash2 size={18} /> ({selectedProducts.length})
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {foodItems.map((item, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={item.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4"
                  >
                  <div className="flex items-center">
                    <input 
                      type="checkbox"
                      checked={selectedProducts.includes(item.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedProducts([...selectedProducts, item.id]);
                        } else {
                          setSelectedProducts(selectedProducts.filter(id => id !== item.id));
                        }
                      }}
                      className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                  </div>
                  <img src={item.image} alt={item.name} className="w-16 h-16 rounded-xl object-cover" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-black text-gray-900">{item.name}</h4>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold text-primary">₹{item.price}</span>
                        <div className="flex items-center gap-2 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
                          <button 
                            onClick={() => {
                              const newStock = Math.max(0, (item.stock || 0) - 1);
                              updateDoc(doc(db, 'foodItems', item.id), { stock: newStock, available: newStock > 0 });
                            }}
                            className="text-gray-400 hover:text-red-500"
                          >
                            <Minus size={10} />
                          </button>
                          <span className={`text-[10px] font-black min-w-[20px] text-center ${(item.stock || 0) < 5 ? 'text-red-500' : 'text-gray-600'}`}>
                            {item.stock || 0}
                          </span>
                          <button 
                            onClick={() => {
                              const newStock = (item.stock || 0) + 1;
                              updateDoc(doc(db, 'foodItems', item.id), { stock: newStock, available: newStock > 0 });
                            }}
                            className="text-gray-400 hover:text-green-500"
                          >
                            <Plus size={10} />
                          </button>
                        </div>
                        <button 
                          onClick={() => toggleProductAvailability(item.id, item.available === false)}
                          className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${item.available !== false ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}
                        >
                          {item.available !== false ? 'On' : 'Off'}
                        </button>
                        {item.isBestSeller && (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md bg-orange-100 text-orange-600 flex items-center gap-1">
                            <Zap size={8} /> Best Seller
                          </span>
                        )}
                      </div>
                    </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingItem(item);
                        setFormData({
                          ...item,
                          name: item.name || '',
                          description: item.description || '',
                          price: item.price || 0,
                          categoryId: item.categoryId || '',
                          subCategoryId: item.subCategoryId || '',
                          image: item.image || '',
                          shopIds: item.shopIds || [],
                          variants: item.variants || [],
                          extras: item.extras || []
                        });
                        setIsModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => {
                        setItemToDelete(item.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {activeTab === 'shops' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h2 className="text-xl font-black text-gray-900 uppercase italic">Shop Partners</h2>
                <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">Hyperlocal Network</span>
              </div>
              <button 
                onClick={() => {
                  setEditingShop(null);
                  setShopFormData({ name: '', image: '', address: '', phone: '', username: '', password: '', email: '', rating: 4.5, isOpen: true, preparationTime: '20-40 mins', deliveryRadius: 5, active: true, location: { lat: 24.5850, lng: 84.7950 } });
                  setIsShopModalOpen(true);
                }}
                className="bg-primary text-white p-4 rounded-2xl shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all"
              >
                <Plus size={24} strokeWidth={3} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {shops.length === 0 && (
                <div className="bg-white p-12 rounded-[2.5rem] border-2 border-dashed border-gray-100 flex flex-col items-center text-center">
                  <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 mb-4">
                    <Store size={40} />
                  </div>
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">No Shops Found</h3>
                  <p className="text-xs font-bold text-gray-400 mt-2">Initialize your delivery network by adding your first shop.</p>
                </div>
              )}
              {shops.map((shop) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={shop.id} 
                  className="bg-white p-5 rounded-[2rem] shadow-sm border border-gray-100 flex items-center gap-5 group hover:border-primary/30 transition-all"
                >
                  <div className="relative">
                    <img src={shop.image} className="w-20 h-20 rounded-[1.5rem] object-cover shadow-md" />
                    <div className={`absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${shop.active ? 'bg-green-500' : 'bg-gray-400 shadow-inner'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-base font-black text-gray-900 truncate uppercase italic">{shop.name}</h4>
                      {shop.isOpen ? (
                        <span className="bg-green-100 text-green-600 text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter">Open</span>
                      ) : (
                        <span className="bg-red-100 text-red-600 text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter">Closed</span>
                      )}
                    </div>
                    <p className="text-[10px] text-gray-500 font-bold flex items-center gap-1">
                      <MapPin size={10} className="text-gray-400" /> {shop.address}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="flex items-center gap-1 text-[10px] font-black text-primary bg-primary/5 px-2 py-0.5 rounded-full uppercase tracking-widest">
                        <Zap size={10} strokeWidth={3} /> {shop.deliveryRadius}km Range
                      </div>
                      <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-0.5 rounded-full">
                         {shop.preparationTime}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => { 
                        setEditingShop(shop); 
                        setShopFormData({
                          ...shop,
                          name: shop.name || '',
                          image: shop.image || '',
                          address: shop.address || '',
                          phone: shop.phone || '',
                          username: shop.username || '',
                          password: shop.password || '',
                          email: shop.email || '',
                          preparationTime: shop.preparationTime || '20-40 mins',
                          location: shop.location || { lat: 24.5850, lng: 84.7950 }
                        } as any); 
                        setIsShopModalOpen(true); 
                      }} 
                      className="p-3 bg-gray-50 text-gray-400 rounded-xl hover:bg-blue-50 hover:text-blue-600 transition-all active:scale-90"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => { setItemToDelete(shop.id); setIsDeleteModalOpen(true); }} 
                      className="p-3 bg-gray-50 text-gray-400 rounded-xl hover:bg-red-50 hover:text-red-600 transition-all active:scale-90"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="space-y-4">
            <button 
              onClick={() => {
                setEditingCategory(null);
                setCategoryFormData({ name: '', image: '' });
                setIsCategoryModalOpen(true);
              }}
              className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Add New Category
            </button>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {categories.map((cat, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={cat.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4"
                  >
                  <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden">
                    {cat.image ? <img src={cat.image} className="w-full h-full object-cover" /> : <ImageIcon size={20} className="text-gray-300" />}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-black text-gray-900">{cat.name}</h4>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingCategory(cat);
                        setCategoryFormData({ 
                          name: cat.name || '', 
                          image: cat.image || '', 
                          subCategories: (cat.subCategories || []).map(sc => ({
                            id: sc.id || '',
                            name: sc.name || '',
                            image: sc.image || ''
                          }))
                        });
                        setIsCategoryModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => {
                        setItemToDelete(cat.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Search users by name, email, or phone..."
                  value={usersSearchTerm}
                  onChange={(e) => setUsersSearchTerm(e.target.value)}
                  className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-4 font-bold text-gray-900 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all shadow-sm"
                />
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={handleRemoveNonGmail}
                  className="bg-yellow-50 text-yellow-600 px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-yellow-100 transition-colors shadow-sm whitespace-nowrap"
                >
                  Clear Non-Gmail
                </button>
                <button 
                  onClick={handleRemoveAllExceptAdmin}
                  className="bg-red-50 text-red-600 px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-red-100 transition-colors shadow-sm whitespace-nowrap"
                >
                  Clear Non-Admins
                </button>
              </div>
            </div>
            <AnimatePresence mode="popLayout">
              {users.filter(u => {
                if (!usersSearchTerm) return u.email || u.name;
                const search = usersSearchTerm.toLowerCase();
                return (u.name?.toLowerCase().includes(search) || u.email?.toLowerCase().includes(search) || u.phone?.toLowerCase().includes(search));
              }).map((user, idx) => (
                <motion.div 
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: idx * 0.03 }}
                  key={user.uid} 
                  className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between"
                >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400 overflow-hidden">
                    {user.photoURL ? <img src={user.photoURL} className="w-full h-full object-cover" /> : <Users size={20} />}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-gray-900">{user.name || 'Anonymous'}</span>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{user.email || 'No Email'}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-1">
                    {(['user', 'shop', 'delivery', 'admin'] as const).map((role) => (
                      <button 
                        key={role}
                        onClick={() => updateUserRole(user.uid, role)}
                        className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${user.role === role ? 'bg-primary text-white' : 'bg-gray-50 text-gray-400'}`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                  {user.role === 'shop' && (
                    <select 
                      value={user.shopId || ''}
                      onChange={(e) => updateUserRole(user.uid, 'shop', e.target.value)}
                      className="text-[8px] font-black uppercase tracking-widest bg-gray-50 border border-gray-100 rounded-lg p-1 outline-none"
                    >
                      <option value="">Assign Shop</option>
                      {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

        {activeTab === 'delivery' && (
          <div className="space-y-6">
            {/* Partner Requests */}
            {partnerRequests.length > 0 && (
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <Bell size={16} className="text-primary" /> Partner Requests
                </h3>
                <div className="space-y-4">
                  {partnerRequests.map((req) => (
                    <div key={req.uid} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-primary shadow-sm">
                          <Users size={20} />
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-gray-900">{req.name}</h4>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{req.phone || req.email}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => approvePartnerRequest(req)}
                          className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors"
                        >
                          <Check size={16} />
                        </button>
                        <button 
                          onClick={() => rejectPartnerRequest(req.uid)}
                          className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button 
              onClick={() => {
                setEditingDeliveryPartner(null);
                setDeliveryFormData({ name: '', phone: '', email: '', password: '', vehicleName: '', vehicleNumber: '', active: true });
                setIsDeliveryModalOpen(true);
              }}
              className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Add Delivery Partner
            </button>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {deliveryPartners.map((partner, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={partner.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between"
                  >
                  <div className="flex items-center gap-3">
                    <div className="bg-gray-100 w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-gray-100">
                      {partner.photoURL ? (
                        <img src={partner.photoURL} alt={partner.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <User size={16} />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-gray-900">{partner.name}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{partner.phone} • {partner.vehicleName || 'No Vehicle'} ({partner.vehicleNumber})</span>
                      <span className="text-[9px] font-bold text-gray-400 mt-0.5">Credentials configured · Edit to reset</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => toggleDeliveryPartnerStatus(partner.id, !partner.active)}
                      className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${partner.active ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}
                    >
                      {partner.active ? 'Active' : 'Inactive'}
                    </button>
                    <button 
                      onClick={() => {
                        setEditingDeliveryPartner(partner);
                        setDeliveryFormData({
                          name: partner.name || '',
                          phone: partner.phone || '',
                          email: partner.email || '',
                          password: partner.password || '',
                          vehicleName: partner.vehicleName || '',
                          vehicleNumber: partner.vehicleNumber || '',
                          active: partner.active ?? true
                        });
                        setIsDeliveryModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => {
                        setItemToDelete(partner.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
              {deliveryPartners.length === 0 && (
                <div className="text-center py-12 bg-white rounded-3xl border-2 border-dashed border-gray-100">
                  <Truck size={48} className="mx-auto text-gray-200 mb-4" />
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">No delivery partners yet</p>
                </div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'banners' && (
          <div className="space-y-4">
            <button 
              onClick={() => {
                setEditingBanner(null);
                setBannerFormData({ title: '', subtitle: '', image: '', link: '', active: true });
                setIsBannerModalOpen(true);
              }}
              className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Add New Banner
            </button>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {banners.map((banner, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={banner.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4"
                  >
                  <div className="w-20 h-12 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden">
                    {banner.image ? <img src={banner.image} className="w-full h-full object-cover" /> : <ImageIcon size={20} className="text-gray-300" />}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-black text-gray-900">{banner.title}</h4>
                    <span className={`text-[8px] font-bold uppercase tracking-widest ${banner.active ? 'text-green-600' : 'text-red-600'}`}>
                      {banner.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingBanner(banner);
                        setBannerFormData({ 
                          title: banner.title || '', 
                          subtitle: banner.subtitle || '', 
                          image: banner.image || '', 
                          link: banner.link || '', 
                          active: banner.active ?? true,
                          type: banner.type || 'banner'
                        });
                        setIsBannerModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => {
                        setItemToDelete(banner.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {activeTab === 'coupons' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  setEditingCoupon(null);
                  setCouponFormData({ code: '', discountType: 'percentage', discountValue: 0, minOrder: 0, maxUsage: 10, expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], active: true });
                  setIsCouponModalOpen(true);
                }}
                className="flex-[2] bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                <Plus size={20} /> Add New
              </button>
              <button 
                onClick={handleResetAllCoupons}
                className="flex-1 bg-red-50 text-red-600 border border-red-100 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Trash2 size={16} /> RESET
              </button>
            </div>

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest px-1">Coupons ({coupons.length})</h2>
              {coupons.length > 2 && (
                <button 
                  onClick={() => setShowAllCoupons(!showAllCoupons)}
                  className="text-[10px] font-black text-primary uppercase tracking-widest"
                >
                  {showAllCoupons ? 'See Less' : 'See All'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {(showAllCoupons ? coupons : coupons.slice(0, 2)).map((coupon, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={coupon.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100"
                  >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Ticket size={16} className="text-primary" />
                      <h4 className="text-sm font-black text-gray-900">{coupon.code}</h4>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => sendCouponNotification(coupon)}
                        className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                        title="Send Notification"
                      >
                        <Zap size={16} />
                      </button>
                      <button 
                        onClick={() => {
                          setEditingCoupon(coupon);
                          setCouponFormData({
                            code: coupon.code || '',
                            discountType: coupon.discountType || 'percentage',
                            discountValue: coupon.discountValue || 0,
                            minOrder: coupon.minOrder || 0,
                            maxUsage: coupon.maxUsage || 10,
                            expiryDate: coupon.expiryDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                            active: coupon.active ?? true
                          });
                          setIsCouponModalOpen(true);
                        }}
                        className="p-2 bg-gray-50 text-gray-600 rounded-lg"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => {
                          setItemToDelete(coupon.id);
                          setIsDeleteModalOpen(true);
                        }}
                        className="p-2 bg-gray-50 text-gray-600 rounded-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                    <span>Value: {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`}</span>
                    <span>Usage: {coupon.usedCount}/{coupon.maxUsage}</span>
                    <span>Min Order: ₹{coupon.minOrder}</span>
                    <span className={safeGetDate(coupon.expiryDate) < new Date() ? 'text-red-600' : ''}>Exp: {formatDate(coupon.expiryDate)}</span>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <button 
              onClick={() => {
                setNotificationFormData({ title: '', body: '', type: 'info' });
                setIsNotificationModalOpen(true);
              }}
              className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Send New Notification
            </button>

            <div className="grid grid-cols-1 gap-4">
              <AnimatePresence mode="popLayout">
                {notifications.map((notif, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.03 }}
                    key={notif.id} 
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      notif.type === 'coupon' ? 'bg-orange-100 text-orange-600' :
                      notif.type === 'order' ? 'bg-blue-100 text-blue-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      <Bell size={20} />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-black text-gray-900">{notif.title}</h4>
                      <p className="text-xs text-gray-500 line-clamp-1">{notif.body}</p>
                      <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">
                        {formatDate(notif.createdAt)} {formatTime(notif.createdAt)}
                      </span>
                    </div>
                    <button 
                      onClick={() => {
                        setItemToDelete(notif.id);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              {notifications.length === 0 && (
                <div className="text-center py-12 bg-white rounded-3xl border-2 border-dashed border-gray-100">
                  <Bell size={48} className="mx-auto text-gray-200 mb-4" />
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">No notifications sent yet</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'polls' && (
          <div className="max-w-5xl mx-auto">
            <AdminPolls />
          </div>
        )}

        {activeTab === 'updates' && (
          <div className="max-w-5xl mx-auto">
            <AdminUpdates />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="p-8 max-w-4xl mx-auto space-y-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-3xl flex items-center justify-center rotate-3">
                <Settings size={32} />
              </div>
              <div>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight">Main Settings</h2>
                <p className="text-sm font-bold text-gray-400 mt-1 uppercase tracking-widest">Global platform configuration</p>
              </div>
            </div>
            {!shopSettings ? (
              <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-gray-100 italic text-gray-400">
                <RefreshCw className="animate-spin mb-4" />
                Loading settings...
              </div>
            ) : (
            <div className="space-y-6">
              {/* Email Notifications - PLACED AT THE TOP */}
              <div className="bg-white p-6 rounded-[2.5rem] border-2 border-primary shadow-sm mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
                      <Mail size={24} />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Gmail Order Bridge</h3>
                      <p className="text-xs font-bold text-primary uppercase tracking-widest">
                        Sending from {emailHealth.senderEmail || 'letszypto@gmail.com'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        !emailHealth.checked
                          ? 'bg-gray-100 text-gray-600 border-gray-200'
                          : emailHealth.emailConfigured
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {!emailHealth.checked
                        ? 'Checking...'
                        : emailHealth.emailConfigured
                          ? 'Gmail Ready'
                          : emailHealth.reachable
                            ? 'Needs App Password'
                            : 'API Offline'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        checkEmailServiceHealth().then((res) => setEmailHealth({ checked: true, ...res }));
                      }}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
                      title="Refresh Gmail bridge status"
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-5 bg-primary/5 rounded-[2rem] border border-primary/10 mb-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${shopSettings?.emailNotificationsEnabled !== false ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-gray-200 text-gray-400'}`}>
                      <Check size={24} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-gray-900">Enable Customer & Shop Order Emails</h4>
                      <p className="text-[10px] font-black text-primary/70 uppercase tracking-widest mt-0.5">
                        Auto-email Customer, Assigned Shop & Admin via letszypto@gmail.com
                      </p>
                    </div>
                  </div>
                  <div 
                    onClick={() => setShopSettings(prev => prev ? {...prev, emailNotificationsEnabled: prev.emailNotificationsEnabled === false} : null)}
                    className={`w-14 h-7 rounded-full p-1 cursor-pointer transition-all ${shopSettings?.emailNotificationsEnabled !== false ? 'bg-primary' : 'bg-gray-300'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-all shadow-sm ${shopSettings?.emailNotificationsEnabled !== false ? 'translate-x-7' : 'translate-x-0'}`} />
                  </div>
                </div>

                {shopSettings?.emailNotificationsEnabled !== false && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-4 px-1"
                  >
                    <div className="p-4 bg-white border border-gray-100 rounded-2xl">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Main Admin Email for Alerts</label>
                      <input 
                        type="email" 
                        value={shopSettings?.adminEmail || 'letszypto@gmail.com'}
                        onChange={e => setShopSettings(prev => prev ? {...prev, adminEmail: e.target.value} : null)}
                        placeholder="letszypto@gmail.com"
                        className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-xl px-4 py-3 text-sm font-black focus:outline-none transition-all"
                      />
                      <p className="text-[9px] font-bold text-gray-500 mt-2 flex items-center gap-1">
                        <Zap size={10} className="text-primary" /> New orders & updates go to Customer, Shop email, and Admin email.
                      </p>
                    </div>

                    {emailHealth.checked && !emailHealth.emailConfigured && (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-1">
                        <p className="font-black uppercase tracking-wider text-[10px]">One-Time Vercel Setup Required</p>
                        <p className="font-medium leading-relaxed">
                          Add <span className="font-black">SMTP_USER=letszypto@gmail.com</span> and <span className="font-black">SMTP_PASS</span> (16-char Google App Password for letszypto@gmail.com) in Vercel Project Settings → Environment Variables, then redeploy.
                        </p>
                      </div>
                    )}

                    <div className="p-4 bg-gray-50 border border-gray-200/70 rounded-2xl">
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block">Send Test Email via letszypto@gmail.com</label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          value={testEmailTo}
                          onChange={(e) => setTestEmailTo(e.target.value)}
                          placeholder="Enter recipient email..."
                          className="flex-1 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-bold focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          disabled={isTestingEmail}
                          onClick={async () => {
                            setIsTestingEmail(true);
                            try {
                              const res = await sendTestGmailEmail(testEmailTo);
                              if (res?.success) {
                                toast.success(`Test email sent to ${testEmailTo}!`);
                              } else {
                                const reason = res?.results?.[0]?.reason || 'SMTP_PASS not set in Vercel';
                                toast.error(`Test email skipped: ${reason}`);
                              }
                            } catch (err: any) {
                              toast.error(err?.response?.data?.error || err?.message || 'Test email failed');
                            } finally {
                              setIsTestingEmail(false);
                            }
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#FFCE00] hover:bg-[#E5B800] text-[#131313] font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 shrink-0"
                        >
                          {isTestingEmail ? 'Sending...' : 'Send Test Email'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
              <div className="flex flex-col mb-8">
                <h3 className="text-xl font-black text-gray-900 mb-2">Shop Operational Status</h3>
                <p className="text-xs font-medium text-gray-500 mb-6">Control whether your shop is open or closed for orders.</p>
                
                <div className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between ${shopSettings?.isOpen ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${shopSettings?.isOpen ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                      {shopSettings?.isOpen ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                    </div>
                    <div>
                      <span className={`text-[10px] font-black uppercase tracking-widest ${shopSettings?.isOpen ? 'text-green-600' : 'text-red-600'}`}>Current Status</span>
                      <h4 className={`text-lg font-black ${shopSettings?.isOpen ? 'text-green-900' : 'text-red-900'}`}>{shopSettings?.isOpen ? 'Open for Orders' : 'Closed for Orders'}</h4>
                    </div>
                  </div>
                  <div 
                    onClick={toggleShopStatus}
                    className={`w-14 h-7 rounded-full p-1 cursor-pointer transition-all ${shopSettings?.isOpen ? 'bg-green-600' : 'bg-red-600'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-all ${shopSettings?.isOpen ? 'translate-x-7' : 'translate-x-0'}`} />
                  </div>
                </div>

                {!shopSettings?.isOpen && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-100 rounded-2xl">
                    <label className="text-[10px] font-black text-red-900 uppercase tracking-widest mb-1.5 block">Closed Message</label>
                    <textarea 
                      value={shopSettings?.closedMessage || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, closedMessage: e.target.value} : null)}
                      placeholder="Enter message to show when shop is closed..."
                      className="w-full bg-white border border-red-100 rounded-xl px-4 py-2 text-xs font-bold focus:outline-none min-h-[60px]"
                    />
                  </div>
                )}

                <div className="mt-6 p-6 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-primary shadow-sm">
                        <Clock size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-gray-900">Auto-Close at Night</h4>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Automatically close shop at 10 PM</p>
                      </div>
                    </div>
                    <div 
                      onClick={() => setShopSettings(prev => prev ? {...prev, autoCloseEnabled: !prev.autoCloseEnabled} : null)}
                      className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-all ${shopSettings?.autoCloseEnabled ? 'bg-primary' : 'bg-gray-300'}`}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full transition-all ${shopSettings?.autoCloseEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
                    </div>
                  </div>
                  
                  {shopSettings?.autoCloseEnabled && (
                    <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200/50">
                      <div className="flex-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Closing Time</label>
                        <input 
                          type="time" 
                          value={shopSettings?.closeTime || '22:00'}
                          onChange={e => setShopSettings(prev => prev ? {...prev, closeTime: e.target.value} : null)}
                          className="w-full bg-white border border-gray-100 rounded-xl px-4 py-2 text-sm font-bold focus:outline-none"
                        />
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-medium text-gray-500 leading-tight">
                          Shop will automatically close every day at this time and reopen at 6:00 AM.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>


              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-6">General Settings</h3>

              <div className="mb-8 p-6 bg-white border-2 border-dashed border-gray-100 rounded-[2.5rem] flex flex-col items-center gap-4">
                <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center overflow-hidden border-2 border-white shadow-lg relative group">
                  {shopSettings.logoImage ? (
                    <img 
                      src={shopSettings.logoImage} 
                      alt="Logo" 
                      className="w-full h-full object-cover" 
                      onLoad={() => setLogoImageLoaded(true)}
                      onError={() => setLogoImageLoaded(true)}
                    />
                  ) : (
                    <Store size={40} className="text-gray-300" />
                  )}
                  {(isUploadingLogo || (!logoImageLoaded && shopSettings.logoImage)) && (
                    <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center">
                      <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin mb-1" />
                      <button 
                        onClick={() => {
                          setIsUploadingLogo(false);
                          setLogoImageLoaded(true);
                        }}
                        className="text-[8px] text-gray-400 font-bold uppercase hover:text-primary"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Shop Logo</h4>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Visible on home and tracking pages</p>
                </div>
                <label className="bg-primary text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer hover:scale-105 transition-all shadow-lg shadow-primary/20">
                  {shopSettings.logoImage ? 'Change Logo' : 'Upload Logo'}
                  <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={isUploadingLogo} />
                </label>
              </div>

              <form onSubmit={handleUpdateSettings} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Preparation Time</label>
                  <input 
                    type="text" 
                    value={shopSettings?.preparationTime || ''}
                    onChange={e => setShopSettings(prev => prev ? {...prev, preparationTime: e.target.value} : null)}
                    placeholder="e.g. 15 mins"
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Delivery Radius (km)</label>
                  <input 
                    type="number" 
                    value={shopSettings?.deliveryRadius || 5}
                    onChange={e => setShopSettings(prev => prev ? {...prev, deliveryRadius: Number(e.target.value)} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Shop Address</label>
                  <input 
                    type="text" 
                    value={shopSettings?.shopAddress || ''}
                    onChange={e => setShopSettings(prev => prev ? {...prev, shopAddress: e.target.value} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Shop Phone</label>
                  <input 
                    type="tel" 
                    value={shopSettings?.shopPhone || ''}
                    onChange={e => setShopSettings(prev => prev ? {...prev, shopPhone: e.target.value} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">How to Use Video Link (YouTube)</label>
                  <input 
                    type="url" 
                    value={shopSettings?.howToLink || ''}
                    placeholder="e.g. https://youtube.com/..."
                    onChange={e => setShopSettings(prev => prev ? {...prev, howToLink: e.target.value} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Cloudinary Cloud Name</label>
                  <input 
                    type="text" 
                    value={shopSettings?.cloudinaryCloudName || ''}
                    placeholder="e.g. dxk0bmtei"
                    onChange={e => setShopSettings(prev => prev ? {...prev, cloudinaryCloudName: e.target.value} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Cloudinary Upload Preset</label>
                  <input 
                    type="text" 
                    value={shopSettings?.cloudinaryUploadPreset || ''}
                    placeholder="e.g. ml_default"
                    onChange={e => setShopSettings(prev => prev ? {...prev, cloudinaryUploadPreset: e.target.value} : null)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-2 px-2">Operating Controls</h3>
                  
                  <div className="flex flex-col justify-end pb-1 bg-white p-4 rounded-xl border border-gray-100">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${shopSettings?.maintenanceMode ? 'bg-red-600 border-red-600' : 'border-gray-300'}`}>
                        {shopSettings?.maintenanceMode && <Check size={14} className="text-white" />}
                      </div>
                      <input 
                        type="checkbox" 
                        className="hidden"
                        checked={shopSettings?.maintenanceMode || false}
                        onChange={e => setShopSettings(prev => prev ? {...prev, maintenanceMode: e.target.checked} : null)}
                      />
                      <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Maintenance Mode (Store Closed)</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Open Time</label>
                      <input 
                        type="time" 
                        value={shopSettings?.openTime || '09:00'}
                        onChange={e => setShopSettings(prev => prev ? {...prev, openTime: e.target.value} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Close Time</label>
                      <input 
                        type="time" 
                        value={shopSettings?.closeTime || '22:00'}
                        onChange={e => setShopSettings(prev => prev ? {...prev, closeTime: e.target.value} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Delivery Fee (₹)</label>
                      <input 
                        type="number" 
                        min="0"
                        value={shopSettings?.deliveryFee ?? 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, deliveryFee: Math.max(0, Number(e.target.value) || 0)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Min Order (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.minOrderAmount || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, minOrderAmount: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Global App Notice</label>
                    <textarea 
                      value={shopSettings?.appNotice || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, appNotice: e.target.value} : null)}
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none min-h-[60px]"
                      placeholder="e.g. Free delivery on all orders today!"
                    />
                  </div>
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-2 px-2">Branding & Theme</h3>
                  
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Shop Name</label>
                    <input 
                      type="text" 
                      value={shopSettings?.shopName || 'Zypto'}
                      onChange={e => setShopSettings(prev => prev ? {...prev, shopName: e.target.value} : null)}
                      placeholder="e.g. Zypto Mart"
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Logo Image URL</label>
                    <input 
                      type="text" 
                      value={shopSettings?.logoImage || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, logoImage: e.target.value} : null)}
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      placeholder="https://..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Primary Color</label>
                      <div className="flex gap-2">
                        <input 
                          type="color" 
                          value={shopSettings?.primaryColor || '#FF385C'}
                          onChange={e => setShopSettings(prev => prev ? {...prev, primaryColor: e.target.value} : null)}
                          className="h-12 w-full bg-white border border-gray-100 rounded-xl p-1 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Accent Color</label>
                      <input 
                        type="color" 
                        value={shopSettings?.accentColor || '#3B82F6'}
                        onChange={e => setShopSettings(prev => prev ? {...prev, accentColor: e.target.value} : null)}
                        className="h-12 w-full bg-white border border-gray-100 rounded-xl p-1 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-2 px-2">Support & Assistance</h3>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Primary Support #</label>
                      <input 
                        type="tel" 
                        value={shopSettings?.supportPhone || ''}
                        onChange={e => setShopSettings(prev => prev ? {...prev, supportPhone: e.target.value} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Alt Support #</label>
                      <input 
                        type="tel" 
                        value={shopSettings?.supportAlternativePhone || ''}
                        onChange={e => setShopSettings(prev => prev ? {...prev, supportAlternativePhone: e.target.value} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">Precoded Support Messages</label>
                      <button 
                        type="button"
                        onClick={() => setShopSettings(prev => prev ? {
                          ...prev,
                          supportPrecodedMessages: [...(prev.supportPrecodedMessages || []), '']
                        } : null)}
                        className="text-[10px] font-black text-primary uppercase"
                      >
                        + Add Message
                      </button>
                    </div>
                    <div className="space-y-2">
                      {(shopSettings?.supportPrecodedMessages || []).map((msg, idx) => (
                        <div key={idx} className="flex gap-2">
                          <input 
                            type="text" 
                            value={msg}
                            placeholder="Message regarding common errors"
                            onChange={e => {
                              const newMsgs = [...(shopSettings?.supportPrecodedMessages || [])];
                              newMsgs[idx] = e.target.value;
                              setShopSettings(prev => prev ? {...prev, supportPrecodedMessages: newMsgs} : null);
                            }}
                            className="flex-1 bg-white border border-gray-100 rounded-xl px-4 py-3 text-xs font-bold focus:outline-none"
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              const newMsgs = (shopSettings?.supportPrecodedMessages || []).filter((_, i) => i !== idx);
                              setShopSettings(prev => prev ? {...prev, supportPrecodedMessages: newMsgs} : null);
                            }}
                            className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-2 px-2">Store Info</h3>
                  
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Store Manager Phone</label>
                    <input 
                      type="text" 
                      value={shopSettings?.shopPhone || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, shopPhone: e.target.value} : null)}
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Support Email</label>
                    <input 
                      type="email" 
                      value={shopSettings?.contactEmail || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, contactEmail: e.target.value} : null)}
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Support Address</label>
                    <textarea 
                      value={shopSettings?.shopAddress || ''}
                      onChange={e => setShopSettings(prev => prev ? {...prev, shopAddress: e.target.value} : null)}
                      className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none min-h-[80px]"
                    />
                  </div>
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-2 px-2">Page Tutorials (GIF/Video)</h3>
                  {['home', 'cart', 'orders', 'profile', 'tracking'].map(page => (
                    <div key={page}>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block capitalize">{page} Page Asset</label>
                      <input 
                        type="text" 
                        value={shopSettings?.pageTutorials?.[page] || ''}
                        placeholder={`https://... (mp4/gif) for ${page}`}
                        onChange={e => setShopSettings(prev => prev ? {
                          ...prev, 
                          pageTutorials: { ...prev.pageTutorials, [page]: e.target.value }
                        } : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100 mt-6">
                  <div className="flex items-center gap-2 mb-2 px-2">
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] flex-1">Checkout Engine Fees</h3>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Delivery Fee (₹)</label>
                      <input 
                        type="number" 
                        min="0"
                        value={shopSettings?.deliveryFee ?? 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, deliveryFee: Math.max(0, Number(e.target.value) || 0)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Handling Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.handlingFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, handlingFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Platform Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.platformFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, platformFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Packaging Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.packagingFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, packagingFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Surge Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.surgeFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, surgeFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Rain Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.rainFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, rainFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Convenience Fee (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.convenienceFee || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, convenienceFee: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">COD Charge (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.codCharge || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, codCharge: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Tax Percentage (%)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.taxPercentage || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, taxPercentage: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Min Order Amount (₹)</label>
                      <input 
                        type="number" 
                        value={shopSettings?.minOrderAmount || 0}
                        onChange={e => setShopSettings(prev => prev ? {...prev, minOrderAmount: Number(e.target.value)} : null)}
                        className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Free Delivery Threshold (₹)</label>
                       <input 
                         type="number" 
                         value={shopSettings?.deliveryFeeThreshold || 0}
                         onChange={e => setShopSettings(prev => prev ? {...prev, deliveryFeeThreshold: Number(e.target.value)} : null)}
                         className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                       />
                    </div>
                  </div>
                </div>

                <div className="space-y-6 bg-gray-50/50 p-6 rounded-[2.5rem] border border-gray-100 mt-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] px-2">Top Donations Viewer</h3>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Enable Donations</span>
                      <div 
                        onClick={() => setShopSettings(prev => prev ? {...prev, enableDonation: !prev.enableDonation} : null)}
                        className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-all ${shopSettings?.enableDonation ? 'bg-pink-500' : 'bg-gray-300'}`}
                      >
                        <div className={`w-4 h-4 bg-white rounded-full transition-all ${shopSettings?.enableDonation ? 'translate-x-6' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex items-center justify-between mb-2">
                       <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">Donors List</label>
                       <button 
                         type="button"
                         onClick={() => setShopSettings(prev => prev ? {
                           ...prev,
                           donations: [...(prev.donations || []), { id: Date.now().toString(), name: '', amount: 0, message: '', date: new Date().toISOString() }]
                         } : null)}
                         className="text-[10px] font-black text-primary uppercase"
                       >
                         + Add Donor
                       </button>
                    </div>
                    <div className="space-y-3">
                      {(shopSettings?.donations || []).map((donor, idx) => (
                        <div key={donor.id} className="p-4 bg-white rounded-2xl border border-gray-100 flex flex-col gap-3">
                           <div className="grid grid-cols-2 gap-3">
                             <input 
                               type="text"
                               placeholder="Donor Name"
                               value={donor.name}
                               onChange={e => {
                                 const newDonations = [...(shopSettings?.donations || [])];
                                 newDonations[idx].name = e.target.value;
                                 setShopSettings(prev => prev ? {...prev, donations: newDonations} : null);
                               }}
                               className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold"
                             />
                             <input 
                               type="number"
                               placeholder="Amount"
                               value={donor.amount}
                               onChange={e => {
                                 const newDonations = [...(shopSettings?.donations || [])];
                                 newDonations[idx].amount = Number(e.target.value);
                                 setShopSettings(prev => prev ? {...prev, donations: newDonations} : null);
                               }}
                               className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold"
                             />
                           </div>
                           <div className="flex gap-2">
                             <input 
                               type="text"
                               placeholder="Message (optional)"
                               value={donor.message || ''}
                               onChange={e => {
                                 const newDonations = [...(shopSettings?.donations || [])];
                                 newDonations[idx].message = e.target.value;
                                 setShopSettings(prev => prev ? {...prev, donations: newDonations} : null);
                               }}
                               className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold"
                             />
                             <button
                               onClick={() => {
                                 const newDonations = (shopSettings?.donations || []).filter((_, i) => i !== idx);
                                 setShopSettings(prev => prev ? {...prev, donations: newDonations} : null);
                               }}
                               className="p-3 text-red-500 bg-red-50 rounded-xl active:scale-95 transition-colors"
                             >
                                <X size={16} />
                             </button>
                           </div>
                        </div>
                      ))}
                      {(!shopSettings?.donations || shopSettings.donations.length === 0) && (
                        <p className="text-xs text-gray-400 italic py-2 text-center border border-dashed border-gray-200 rounded-xl">No donors added yet. Will be displayed on App home screen.</p>
                      )}
                    </div>
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                >
                  Save Settings
                </button>
              </form>

              <div className="mt-8 pt-8 border-t border-gray-100">
                <h3 className="text-lg font-black text-gray-900 mb-4">Maintenance</h3>
              </div>
            </div>
            </div>
            )}
          </div>
        )}
      </div>

      {/* Banner Modal */}
      <AnimatePresence>
        {isBannerModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xl font-black text-gray-900">{editingBanner ? 'Edit Banner' : 'Add Banner'}</h2>
                  <button onClick={() => setIsBannerModalOpen(false)} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
                </div>

                <form onSubmit={handleSaveBanner} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Display Type</label>
                    <select 
                      value={bannerFormData.type}
                      onChange={e => setBannerFormData({...bannerFormData, type: e.target.value as any})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="banner">Standard Banner (with Text)</option>
                      <option value="gif">Full Image / GIF (No Text)</option>
                      <option value="video">MP4 Video (No Text)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Title</label>
                    <input 
                      type="text" 
                      required
                      value={bannerFormData.title}
                      onChange={e => setBannerFormData({...bannerFormData, title: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Subtitle</label>
                    <input 
                      type="text" 
                      value={bannerFormData.subtitle}
                      onChange={e => setBannerFormData({...bannerFormData, subtitle: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Tap Link (Optional)</label>
                    <input 
                      type="text" 
                      placeholder="e.g. /search or https://..."
                      value={bannerFormData.link || ''}
                      onChange={e => setBannerFormData({...bannerFormData, link: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Image</label>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2 relative">
                        <input 
                          type="text" 
                          required
                          placeholder="Paste direct image URL (https://...)"
                          value={bannerFormData.image}
                          onChange={e => setBannerFormData({...bannerFormData, image: e.target.value})}
                          onBlur={e => {
                            const cleaned = normalizeImageUrl(e.target.value);
                            if (cleaned !== e.target.value) setBannerFormData({...bannerFormData, image: cleaned});
                          }}
                          className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <label className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-3 rounded-xl cursor-pointer flex items-center justify-center transition-colors" title="Upload from device">
                          <Upload size={18} />
                          <input type="file" className="hidden" accept="image/*,video/mp4" onChange={handleBannerImageUpload} disabled={isUploadingBanner} />
                        </label>
                      </div>
                      {bannerFormData.type !== 'video' && getImageLinkIssue(bannerFormData.image) && (
                        <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5">
                          <AlertCircle size={14} className="shrink-0 mt-0.5" />
                          <span>{getImageLinkIssue(bannerFormData.image)}</span>
                        </p>
                      )}
                      {isUploadingBanner && <span className="text-[10px] text-primary uppercase font-bold tracking-widest animate-pulse">Uploading...</span>}
                      {bannerFormData.image && (
                        <AdminImageThumb url={bannerFormData.image} className="w-full h-24 mt-1" rounded="rounded-xl" />
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      checked={bannerFormData.active}
                      onChange={e => setBannerFormData({...bannerFormData, active: e.target.checked})}
                      id="bannerActive"
                    />
                    <label htmlFor="bannerActive" className="text-xs font-bold text-gray-700">Active</label>
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                  >
                    {editingBanner ? 'Update Banner' : 'Add Banner'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Coupon Modal */}
      <AnimatePresence>
        {isCouponModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xl font-black text-gray-900">{editingCoupon ? 'Edit Coupon' : 'Add Coupon'}</h2>
                  <button onClick={() => setIsCouponModalOpen(false)} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
                </div>

                <form onSubmit={handleSaveCoupon} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Coupon Code</label>
                    <input 
                      type="text" 
                      required
                      value={couponFormData.code}
                      onChange={e => setCouponFormData({...couponFormData, code: e.target.value.toUpperCase()})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Type</label>
                      <select 
                        value={couponFormData.discountType}
                        onChange={e => setCouponFormData({...couponFormData, discountType: e.target.value as any})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed (₹)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Value</label>
                      <input 
                        type="number" 
                        required
                        value={couponFormData.discountValue}
                        onChange={e => setCouponFormData({...couponFormData, discountValue: Number(e.target.value)})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Min Order (₹)</label>
                      <input 
                        type="number" 
                        required
                        value={couponFormData.minOrder}
                        onChange={e => setCouponFormData({...couponFormData, minOrder: Number(e.target.value)})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Max Usage</label>
                      <input 
                        type="number" 
                        required
                        value={couponFormData.maxUsage}
                        onChange={e => setCouponFormData({...couponFormData, maxUsage: Number(e.target.value)})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Expiry Date</label>
                    <input 
                      type="date" 
                      required
                      value={couponFormData.expiryDate}
                      onChange={e => setCouponFormData({...couponFormData, expiryDate: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none"
                    />
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                  >
                    {editingCoupon ? 'Update Coupon' : 'Add Coupon'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Category Modal */}
      <AnimatePresence>
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xl font-black text-gray-900">{editingCategory ? 'Edit Category' : 'Add Category'}</h2>
                  <button onClick={() => setIsCategoryModalOpen(false)} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
                </div>

                <form onSubmit={handleSaveCategory} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Category Name</label>
                    <input 
                      type="text" 
                      required
                      value={categoryFormData.name}
                      onChange={e => setCategoryFormData({...categoryFormData, name: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Image URL or Upload</label>
                    <div className="flex gap-2 items-center">
                      <input 
                        type="text" 
                        placeholder="Paste direct image URL..."
                        value={categoryFormData.image}
                        onChange={e => setCategoryFormData({...categoryFormData, image: e.target.value})}
                        onBlur={e => {
                          const cleaned = normalizeImageUrl(e.target.value);
                          if (cleaned !== e.target.value) setCategoryFormData({...categoryFormData, image: cleaned});
                        }}
                        className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <label className="bg-gray-100 hover:bg-gray-200 text-gray-700 p-3 rounded-xl cursor-pointer flex items-center justify-center" title="Upload image">
                        <Upload size={18} />
                        <input type="file" className="hidden" accept="image/*" onChange={e => handleCategoryImageUpload(e)} disabled={isUploadingCategoryImg} />
                      </label>
                      <AdminImageThumb url={categoryFormData.image} />
                    </div>
                    {getImageLinkIssue(categoryFormData.image) && (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{getImageLinkIssue(categoryFormData.image)}</span>
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-gray-100">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sub-Categories</label>
                      <button 
                        type="button"
                        onClick={() => setCategoryFormData({
                          ...categoryFormData,
                          subCategories: [...(categoryFormData.subCategories || []), { id: `sub-${Math.random().toString(36).substr(2, 9)}`, name: '', image: '' }]
                        })}
                        className="text-[10px] font-black text-primary uppercase"
                      >
                        + Add Sub
                      </button>
                    </div>
                    <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                      {categoryFormData.subCategories?.map((sub, idx) => (
                        <div key={idx} className="flex flex-col gap-2 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                          <div className="flex gap-2">
                            <input 
                              type="text" 
                              placeholder="Sub-category name"
                              value={sub.name}
                              onChange={e => {
                                const newSubs = [...categoryFormData.subCategories];
                                newSubs[idx].name = e.target.value;
                                setCategoryFormData({...categoryFormData, subCategories: newSubs});
                              }}
                              className="flex-1 bg-white border border-gray-100 rounded-xl px-4 py-2 text-xs font-bold outline-none"
                            />
                            <button 
                              type="button"
                              onClick={() => {
                                const newSubs = categoryFormData.subCategories.filter((_, i) => i !== idx);
                                setCategoryFormData({...categoryFormData, subCategories: newSubs});
                              }}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="flex gap-2 items-center">
                            <input 
                              type="text" 
                              placeholder="Sub-category image URL"
                              value={sub.image}
                              onChange={e => {
                                const newSubs = [...categoryFormData.subCategories];
                                newSubs[idx].image = e.target.value;
                                setCategoryFormData({...categoryFormData, subCategories: newSubs});
                              }}
                              onBlur={e => {
                                const cleaned = normalizeImageUrl(e.target.value);
                                if (cleaned !== e.target.value) {
                                  const newSubs = [...categoryFormData.subCategories];
                                  newSubs[idx].image = cleaned;
                                  setCategoryFormData({...categoryFormData, subCategories: newSubs});
                                }
                              }}
                              className="flex-1 bg-white border border-gray-100 rounded-xl px-4 py-2 text-[10px] font-bold outline-none"
                            />
                            <label className="bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 p-2 rounded-lg cursor-pointer" title="Upload image">
                              <Upload size={14} />
                              <input type="file" className="hidden" accept="image/*" onChange={e => handleCategoryImageUpload(e, idx)} disabled={isUploadingCategoryImg} />
                            </label>
                            <AdminImageThumb url={sub.image} className="w-8 h-8" rounded="rounded-lg" />
                          </div>
                          {getImageLinkIssue(sub.image) && (
                            <p className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                              {getImageLinkIssue(sub.image)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                  >
                    {editingCategory ? 'Update Category' : 'Add Category'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-xs rounded-[2rem] p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                <Trash2 size={32} />
              </div>
              <h3 className="text-lg font-black text-gray-900 mb-2">
                {isBulkDelete ? `Delete ${selectedProducts.length} Products?` : `Delete ${
                  activeTab === 'menu' ? 'Product' : 
                  activeTab === 'categories' ? 'Category' : 
                  activeTab === 'banners' ? 'Banner' : 
                  activeTab === 'coupons' ? 'Coupon' : 
                  activeTab === 'shops' ? 'Shop' :
                  activeTab === 'delivery' ? 'Partner' : 'Item'
                }?`}
              </h3>
              <p className="text-sm text-gray-500 font-medium mb-8">This action cannot be undone. Are you sure?</p>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => {
                    setIsDeleteModalOpen(false);
                    setIsBulkDelete(false);
                  }}
                  className="bg-gray-100 text-gray-600 py-3 rounded-xl font-bold text-xs uppercase tracking-widest active:scale-95 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDelete}
                  className="bg-red-600 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-red-200"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset Confirmation Modal */}
      <AnimatePresence>
        {isResetConfirmModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl overflow-hidden text-center"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-red-600" />
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight mb-2">Reset All Orders?</h3>
              <p className="text-sm font-medium text-gray-500 leading-relaxed mb-8">
                This action will permanently delete <span className="text-red-600 font-black">{orders.length}</span> orders. This cannot be undone.
              </p>
              <div className="flex flex-col w-full gap-3">
                <button 
                  onClick={handleResetOrders}
                  className="w-full bg-red-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-red-200 active:scale-95 transition-all"
                >
                  Yes, Delete Everything
                </button>
                <button 
                  onClick={() => setIsResetConfirmModalOpen(false)}
                  className="w-full bg-gray-100 text-gray-600 py-4 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Notification Modal */}
      <AnimatePresence>
        {isShopModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-8 border-b border-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h2 className="text-xl font-black text-gray-900 uppercase italic tracking-tighter">
                      {editingShop ? 'Edit Shop Partner' : 'Invite New Shop'}
                    </h2>
                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Network Deployment</span>
                  </div>
                  <button onClick={() => { setIsShopModalOpen(false); setEditingShop(null); }} className="p-3 bg-gray-50 text-gray-400 rounded-2xl hover:bg-red-50 hover:text-red-500 transition-all">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 pt-6 pb-24 hide-scrollbar">
                <form onSubmit={handleSaveShop} className="space-y-6">
                  <div className="grid grid-cols-1 gap-6">
                    {/* PLACED EMAIL AT TOP FOR VISIBILITY */}
                    <div className="bg-primary/5 p-4 rounded-2xl border-2 border-primary/10">
                      <label className="text-[10px] font-black text-primary uppercase tracking-widest mb-1.5 block">Shop Notification Email (Invoices)</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/40" size={18} />
                        <input 
                          type="email"
                          required
                          placeholder="supportzypto@gmail.com"
                          className="w-full bg-white border-2 border-primary/20 focus:border-primary rounded-xl px-5 py-3 pl-11 text-sm font-black transition-all"
                          value={shopFormData.email || ''}
                          onChange={e => setShopFormData({...shopFormData, email: e.target.value})}
                        />
                      </div>
                      <p className="text-[9px] font-bold text-primary/40 mt-2 px-1">Important: This email receives order invoices.</p>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Shop Identity (Name)</label>
                      <input 
                        required
                        placeholder="e.g. Zypto Mart West"
                        className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold transition-all"
                        value={shopFormData.name}
                        onChange={e => setShopFormData({...shopFormData, name: e.target.value})}
                      />
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setIsShopMapPickerOpen(true)}
                        className="w-full bg-primary/10 hover:bg-primary/15 border-2 border-primary/20 text-primary py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                      >
                        <MapPin size={16} /> Pick Shop on Google Map
                      </button>
                      <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block text-center">Latitude</label>
                        <input 
                          type="number"
                          step="0.000001"
                          required
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold text-center"
                          value={shopFormData.location?.lat ?? 24.5850}
                          onChange={e => setShopFormData({...shopFormData, location: { ...shopFormData.location, lat: Number(e.target.value) }})}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block text-center">Longitude</label>
                        <input 
                          type="number"
                          step="0.000001"
                          required
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold text-center"
                          value={shopFormData.location?.lng ?? 84.7950}
                          onChange={e => setShopFormData({...shopFormData, location: { ...shopFormData.location, lng: Number(e.target.value) }})}
                        />
                      </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Store Image (URL)</label>
                      <div className="flex gap-4">
                        <input 
                          required
                          className="flex-1 bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.image}
                          onChange={e => setShopFormData({...shopFormData, image: e.target.value})}
                        />
                        <div className="w-14 h-14 bg-gray-100 rounded-2xl overflow-hidden border-2 border-border-subtle shrink-0">
                          {shopFormData.image ? <img src={shopFormData.image} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-300"><ImageIcon size={20} /></div>}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Manager Gmail (Google Auth)</label>
                        <input 
                          required
                          placeholder="e.g. admin@shop.com"
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.username}
                          onChange={e => setShopFormData({...shopFormData, username: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Access Password (Optional)</label>
                        <input 
                          type="text"
                          placeholder="Leave blank for Google Auth"
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.password}
                          onChange={e => setShopFormData({...shopFormData, password: e.target.value})}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Phone Contact</label>
                        <input 
                          required
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.phone}
                          onChange={e => setShopFormData({...shopFormData, phone: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Delivery Radius (km)</label>
                        <input 
                          type="number"
                          required
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.deliveryRadius}
                          onChange={e => setShopFormData({...shopFormData, deliveryRadius: Number(e.target.value)})}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Avg. Prep Time</label>
                        <input 
                          required
                          placeholder="e.g. 15 mins"
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.preparationTime}
                          onChange={e => setShopFormData({...shopFormData, preparationTime: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Rating (1-5)</label>
                        <input 
                          type="number"
                          step="0.1"
                          min="1"
                          max="5"
                          required
                          className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold"
                          value={shopFormData.rating}
                          onChange={e => setShopFormData({...shopFormData, rating: Number(e.target.value)})}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-6 py-2">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full relative transition-all duration-300 ${shopFormData.active ? 'bg-green-500' : 'bg-gray-200'}`}>
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 ${shopFormData.active ? 'left-7' : 'left-1'}`} />
                        </div>
                        <input 
                          type="checkbox" 
                          className="hidden"
                          checked={shopFormData.active}
                          onChange={e => setShopFormData({...shopFormData, active: e.target.checked})}
                        />
                        <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Shop Active</span>
                      </label>

                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full relative transition-all duration-300 ${shopFormData.isOpen ? 'bg-blue-500' : 'bg-gray-200'}`}>
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 ${shopFormData.isOpen ? 'left-7' : 'left-1'}`} />
                        </div>
                        <input 
                          type="checkbox" 
                          className="hidden"
                          checked={shopFormData.isOpen}
                          onChange={e => setShopFormData({...shopFormData, isOpen: e.target.checked})}
                        />
                        <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Currently Open</span>
                      </label>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Full address</label>
                      <textarea 
                        required
                        className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/20 rounded-2xl px-5 py-4 text-sm font-bold min-h-[80px]"
                        value={shopFormData.address}
                        onChange={e => setShopFormData({...shopFormData, address: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="fixed bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-white via-white to-transparent">
                    <button 
                      type="submit"
                      className="w-full bg-accent text-white py-4 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-accent/20 active:scale-95 transition-all flex items-center justify-center gap-3"
                    >
                      <CheckCircle2 size={18} /> {editingShop ? 'Deploy Updates' : 'Activate Shop'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isNotificationModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-black text-gray-900">Send Notification</h2>
                <button onClick={() => setIsNotificationModalOpen(false)} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
              </div>

              <form onSubmit={handleSaveNotification} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Title</label>
                  <input 
                    type="text" 
                    required
                    value={notificationFormData.title}
                    onChange={e => setNotificationFormData({...notificationFormData, title: e.target.value})}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="e.g. New Coupon!"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Message</label>
                  <textarea 
                    required
                    value={notificationFormData.body}
                    onChange={e => setNotificationFormData({...notificationFormData, body: e.target.value})}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px]"
                    placeholder="Enter notification message..."
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Type</label>
                  <select 
                    value={notificationFormData.type}
                    onChange={e => setNotificationFormData({...notificationFormData, type: e.target.value as any})}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="info">Information</option>
                    <option value="coupon">Coupon/Offer</option>
                    <option value="order">Order Update</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                >
                  Send Notification
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDeliveryModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xl font-black text-gray-900">{editingDeliveryPartner ? 'Edit Partner' : 'Add Delivery Partner'}</h2>
                  <button onClick={() => {
                    setIsDeliveryModalOpen(false);
                    setEditingDeliveryPartner(null);
                  }} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
                </div>

                <form onSubmit={handleSaveDeliveryPartner} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Name</label>
                    <input 
                      type="text" 
                      required
                      value={deliveryFormData.name}
                      onChange={e => setDeliveryFormData({...deliveryFormData, name: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Phone Number</label>
                    <input 
                      type="tel" 
                      required
                      value={deliveryFormData.phone}
                      onChange={e => setDeliveryFormData({...deliveryFormData, phone: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Gmail (Google Auth)</label>
                    <input 
                      type="email" 
                      placeholder="e.g. driver@gmail.com"
                      value={deliveryFormData.email || ''}
                      onChange={e => setDeliveryFormData({...deliveryFormData, email: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Vehicle Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Honda SP125"
                      value={deliveryFormData.vehicleName}
                      onChange={e => setDeliveryFormData({...deliveryFormData, vehicleName: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Vehicle Number</label>
                    <input 
                      type="text" 
                      placeholder="e.g. WB 54 B 1234"
                      value={deliveryFormData.vehicleNumber}
                      onChange={e => setDeliveryFormData({...deliveryFormData, vehicleNumber: e.target.value.toUpperCase()})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Password / ID</label>
                    <input 
                      type="text" 
                      required
                      value={deliveryFormData.password}
                      onChange={e => setDeliveryFormData({...deliveryFormData, password: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                  >
                    {editingDeliveryPartner ? 'Update Partner' : 'Create Partner'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8 max-h-[85vh] overflow-y-auto hide-scrollbar">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xl font-black text-gray-900">{editingItem ? 'Edit Product' : 'Add Product'}</h2>
                  <button onClick={() => setIsModalOpen(false)} className="p-2 bg-gray-50 rounded-full"><X size={20} /></button>
                </div>

                <form onSubmit={handleSaveProduct} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Select Shops (Availability)</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <button 
                        type="button"
                        onClick={() => {
                          if (formData.shopIds?.length === shops.length) {
                            setFormData({...formData, shopIds: []});
                          } else {
                            setFormData({...formData, shopIds: shops.map(s => s.id)});
                          }
                        }}
                        className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2 ${
                          formData.shopIds?.length === shops.length
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white text-gray-400 border-gray-100 hover:border-primary/30'
                        }`}
                      >
                        All Shops
                      </button>
                      {shops.map(shop => (
                        <button 
                          key={shop.id}
                          type="button"
                          onClick={() => {
                            const currentIds = formData.shopIds || [];
                            if (currentIds.includes(shop.id)) {
                              setFormData({...formData, shopIds: currentIds.filter(id => id !== shop.id)});
                            } else {
                              setFormData({...formData, shopIds: [...currentIds, shop.id]});
                            }
                          }}
                          className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2 ${
                            formData.shopIds?.includes(shop.id)
                              ? 'bg-accent text-white border-accent'
                              : 'bg-white text-gray-400 border-gray-100 hover:border-primary/30'
                          }`}
                        >
                          {shop.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Product Name</label>
                    <input 
                      type="text" 
                      required
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Unit (e.g. 1 kg, 500 ml)</label>
                    <input 
                      type="text" 
                      required
                      value={formData.unit}
                      onChange={e => setFormData({...formData, unit: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Description</label>
                    <textarea 
                      required
                      value={formData.description}
                      onChange={e => setFormData({...formData, description: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Price (₹)</label>
                      <input 
                        type="number" 
                        required
                        value={formData.price}
                        onChange={e => setFormData({...formData, price: Number(e.target.value)})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Category</label>
                      <select 
                        required
                        value={formData.categoryId}
                        onChange={e => setFormData({...formData, categoryId: e.target.value, subCategoryId: ''})}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        <option value="">Select Category</option>
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Sub-Category</label>
                    <select 
                      value={formData.subCategoryId}
                      onChange={e => setFormData({...formData, subCategoryId: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                      disabled={!formData.categoryId}
                    >
                      <option value="">Select Sub-Category (Optional)</option>
                      {categories.find(c => c.id === formData.categoryId)?.subCategories?.map(sub => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-6 py-2">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${formData.isBestSeller ? 'bg-orange-600 border-orange-600' : 'border-gray-300 group-hover:border-orange-600'}`}>
                        {formData.isBestSeller && <Check size={14} className="text-white" />}
                      </div>
                      <input 
                        type="checkbox" 
                        className="hidden"
                        checked={formData.isBestSeller}
                        onChange={e => setFormData({...formData, isBestSeller: e.target.checked})}
                      />
                      <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Best Seller</span>
                    </label>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">
                      Main Image URL or Upload
                    </label>
                    <div className="flex gap-2 items-center">
                      <input 
                        type="text" 
                        required
                        placeholder="Paste direct image link or upload"
                        value={formData.image}
                        onChange={e => setFormData({...formData, image: e.target.value})}
                        onBlur={e => {
                          const cleaned = normalizeImageUrl(e.target.value);
                          if (cleaned !== e.target.value) setFormData({...formData, image: cleaned});
                        }}
                        className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <label className="bg-gray-100 hover:bg-gray-200 text-gray-700 w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 cursor-pointer" title="Upload from phone">
                        <Upload size={18} />
                        <input type="file" className="hidden" accept="image/*" onChange={e => handleProductImageUpload(e)} disabled={isUploadingProductImg} />
                      </label>
                      <AdminImageThumb url={formData.image} className="w-11 h-11" rounded="rounded-xl" />
                    </div>
                    {isUploadingProductImg && (
                      <p className="mt-1 text-[10px] font-bold text-accent uppercase tracking-wider animate-pulse">Uploading photo...</p>
                    )}
                    {getImageLinkIssue(formData.image) && (
                      <p className="mt-2 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-2 leading-snug">
                        <AlertCircle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                        <span>{getImageLinkIssue(formData.image)}</span>
                      </p>
                    )}
                    {!getImageLinkIssue(formData.image) && formData.image && normalizeImageUrl(formData.image) !== formData.image.trim() && (
                      <p className="mt-1.5 text-[10px] font-semibold text-emerald-700">
                        Direct image link detected — will auto-clean when you save.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 block flex items-center justify-between">
                      Gallery Images (Multiple)
                      <button 
                        type="button"
                        onClick={() => setFormData({
                          ...formData,
                          images: [...(formData.images || []), '']
                        })}
                        className="text-primary flex items-center gap-1 font-bold"
                      >
                        <Plus size={12} /> Add image
                      </button>
                    </label>
                    <div className="space-y-2">
                      {(formData.images || []).map((img, idx) => {
                        const issue = getImageLinkIssue(img);
                        return (
                          <div key={idx} className="bg-gray-50 p-2 rounded-xl border border-gray-100 space-y-1.5">
                            <div className="flex gap-2 items-center">
                              <input 
                                type="text" 
                                placeholder="Direct image URL or upload"
                                value={img}
                                onChange={e => {
                                  const newImages = [...(formData.images || [])];
                                  newImages[idx] = e.target.value;
                                  setFormData({...formData, images: newImages});
                                }}
                                onBlur={e => {
                                  const cleaned = normalizeImageUrl(e.target.value);
                                  if (cleaned !== e.target.value) {
                                    const newImages = [...(formData.images || [])];
                                    newImages[idx] = cleaned;
                                    setFormData({...formData, images: newImages});
                                  }
                                }}
                                className="flex-1 bg-white border border-gray-100 rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                              />
                              <label className="bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 p-2 rounded-lg cursor-pointer shrink-0" title="Upload photo">
                                <Upload size={14} />
                                <input type="file" className="hidden" accept="image/*" onChange={e => handleProductImageUpload(e, idx)} disabled={isUploadingProductImg} />
                              </label>
                              <AdminImageThumb url={img} className="w-8 h-8" rounded="rounded-lg" />
                              <button 
                                type="button"
                                onClick={() => {
                                  const newImages = (formData.images || []).filter((_, i) => i !== idx);
                                  setFormData({...formData, images: newImages});
                                }}
                                className="text-red-500 p-1 shrink-0"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            {issue && (
                              <p className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
                                {issue}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Extras Section */}
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 block flex items-center justify-between">
                      Extras (Optional)
                      <button 
                        type="button"
                        onClick={() => setFormData({
                          ...formData,
                          extras: [...(formData.extras || []), { id: Math.random().toString(36).substr(2, 9), name: '', price: 0 }]
                        })}
                        className="text-primary flex items-center gap-1"
                      >
                        <Plus size={12} /> Add Extra
                      </button>
                    </label>
                    <div className="space-y-3">
                      {formData.extras?.map((extra, idx) => (
                        <div key={extra.id} className="flex gap-2 items-center bg-gray-50 p-3 rounded-xl border border-gray-100">
                          <input 
                            type="text" 
                            placeholder="Name (e.g. Extra Cheese)"
                            value={extra.name}
                            onChange={e => {
                              const newExtras = [...(formData.extras || [])];
                              newExtras[idx].name = e.target.value;
                              setFormData({...formData, extras: newExtras});
                            }}
                            className="flex-1 bg-white border border-gray-100 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
                          />
                          <input 
                            type="number" 
                            placeholder="Price"
                            value={extra.price}
                            onChange={e => {
                              const newExtras = [...(formData.extras || [])];
                              newExtras[idx].price = Number(e.target.value);
                              setFormData({...formData, extras: newExtras});
                            }}
                            className="w-20 bg-white border border-gray-100 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              const newExtras = formData.extras?.filter((_, i) => i !== idx);
                              setFormData({...formData, extras: newExtras});
                            }}
                            className="text-red-500 p-1"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Variants Section */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Variants (e.g. Half/Full)</label>
                      <button 
                        type="button"
                        onClick={() => {
                          const newVariants = [...(formData.variants || []), { id: Date.now().toString(), name: '', price: formData.price || 0 }];
                          setFormData({...formData, variants: newVariants});
                        }}
                        className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-1"
                      >
                        <Plus size={12} /> Add Variant
                      </button>
                    </div>
                    
                    {(formData.variants || []).map((variant, index) => (
                      <div key={variant.id} className="flex gap-2 items-end bg-gray-50 p-3 rounded-xl border border-gray-100">
                        <div className="flex-1">
                          <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Name</label>
                          <input 
                            type="text"
                            placeholder="e.g. Full Plate"
                            value={variant.name}
                            onChange={(e) => {
                              const newVariants = [...(formData.variants || [])];
                              newVariants[index].name = e.target.value;
                              setFormData({...formData, variants: newVariants});
                            }}
                            className="w-full bg-white border border-gray-100 rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                          />
                        </div>
                        <div className="w-24">
                          <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Price (₹)</label>
                          <input 
                            type="number"
                            placeholder="0"
                            value={variant.price}
                            onChange={(e) => {
                              const newVariants = [...(formData.variants || [])];
                              newVariants[index].price = Number(e.target.value);
                              setFormData({...formData, variants: newVariants});
                            }}
                            className="w-full bg-white border border-gray-100 rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                          />
                        </div>
                        <button 
                          type="button"
                          onClick={() => {
                            const newVariants = (formData.variants || []).filter((_, i) => i !== index);
                            setFormData({...formData, variants: newVariants});
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 py-2">
                    <input 
                      type="checkbox" 
                      id="productAvailable"
                      checked={formData.available !== false}
                      onChange={e => setFormData({...formData, available: e.target.checked})}
                      className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <label htmlFor="productAvailable" className="text-xs font-bold text-gray-700 uppercase tracking-widest">Available for Order</label>
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 mt-4 active:scale-[0.98] transition-all"
                  >
                    {editingItem ? 'Update Product' : 'Add Product'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isResetConfirmModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-xs rounded-[2rem] p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h2 className="text-xl font-black text-gray-900 mb-2">Reset All Orders?</h2>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest leading-relaxed mb-8">
                This will permanently delete all order history. This action cannot be undone.
              </p>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleResetOrders}
                  className="w-full bg-red-600 text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 active:scale-95 transition-all"
                >
                  Yes, Delete All
                </button>
                <button 
                  onClick={() => setIsResetConfirmModalOpen(false)}
                  className="w-full bg-gray-100 text-gray-500 py-4 rounded-xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedOrderForInvoice && (
          <Invoice order={selectedOrderForInvoice} onClose={() => setSelectedOrderForInvoice(null)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBulkImportModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
              <div className="flex items-center justify-between mb-8">
                <div className="flex flex-col">
                  <h2 className="text-xl font-black text-gray-900 uppercase italic tracking-tighter">Bulk Product Hub</h2>
                  <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Import Management</span>
                </div>
                <button onClick={() => setIsBulkImportModalOpen(false)} className="p-2 bg-gray-50 rounded-full hover:bg-red-50 text-gray-400 hover:text-red-500 transition-all"><X size={20} /></button>
              </div>

              <div className="space-y-6">
                <div className="bg-bg-sub/50 p-4 rounded-3xl border border-dashed border-primary/20">
                  <p className="text-[9px] font-black text-text-muted uppercase tracking-[0.2em] mb-4">JSON Template (Copy & Edit):</p>
                  <pre className="text-[9px] font-mono text-primary overflow-x-auto whitespace-pre-wrap leading-tight bg-white p-4 rounded-xl border border-border-subtle shadow-inner max-h-32">
{`[
  {
    "name": "Amul Butter 100g",
    "description": "Pure milk butter",
    "price": 55,
    "categoryId": "2",
    "subCategoryId": "2-2",
    "image": "https://example.com/butter.jpg",
    "unit": "100g",
    "stock": 50,
    "shopIds": ["zypto-1", "zypto-2"]
  }
]`}
                  </pre>
                </div>

                <textarea 
                  value={bulkImportData}
                  onChange={e => setBulkImportData(e.target.value)}
                  className="w-full bg-gray-50 border-2 border-border-subtle rounded-3xl px-6 py-5 text-xs font-mono focus:outline-none focus:border-primary/40 min-h-[250px] shadow-inner transition-all placeholder:opacity-30"
                  placeholder='Paste your JSON array here...'
                />
                
                <div className="flex gap-4">
                  <button 
                    onClick={() => setIsBulkImportModalOpen(false)}
                    className="flex-1 px-4 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest text-text-muted hover:bg-gray-100 transition-all border border-border-subtle"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleBulkImport}
                    className="flex-[2] bg-primary text-white py-4 rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-xl shadow-primary/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    <Plus size={16} /> Deploy Products
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeChatOrderId && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center p-0 lg:p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              className="relative bg-white w-full max-w-md h-full lg:h-[80vh] lg:rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Chat Header */}
              <div className="px-6 py-6 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setActiveChatOrderId(null)}
                    className="p-3 bg-gray-50 rounded-2xl"
                  >
                    <ArrowLeft size={20} className="text-gray-600" />
                  </button>
                  <div>
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">
                      Chat with Customer
                    </h3>
                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-0.5">Order #{activeChatOrderId.slice(-6).toUpperCase()}</p>
                  </div>
                </div>
                <button onClick={() => setActiveChatOrderId(null)} className="p-2 text-gray-400 hover:text-red-500">
                  <X size={20} />
                </button>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30 hide-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                      <MessageSquare size={40} className="text-gray-300" />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest">No messages yet</p>
                  </div>
                )}
                {chatMessages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`flex flex-col ${msg.sender === 'partner' ? 'items-end' : 'items-start'}`}
                  >
                    <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm font-bold shadow-sm ${
                      msg.sender === 'partner' 
                        ? 'bg-primary text-white rounded-tr-none' 
                        : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
                    }`}>
                      {msg.text}
                    </div>
                    <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest mt-1 px-1">
                      {msg.timestamp?.seconds ? new Date(msg.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                    </span>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-6 border-t border-gray-100 bg-white shadow-[0_-10px_30px_rgba(0,0,0,0.02)]">
                <form onSubmit={handleSendChatMessage} className="flex gap-3">
                  <input 
                    type="text" 
                    value={newChatMessage}
                    onChange={(e) => setNewChatMessage(e.target.value)}
                    placeholder="Reply to customer..."
                    className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:border-primary transition-all lg:py-5"
                  />
                  <button 
                    type="submit"
                    disabled={!newChatMessage.trim()}
                    className="bg-primary text-white p-4 lg:p-5 rounded-2xl shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Zap size={24} className="fill-white" />
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LocationPickerModal
        isOpen={isShopMapPickerOpen}
        onClose={() => setIsShopMapPickerOpen(false)}
        title="Pick Shop Location"
        initialAddress={shopFormData.address}
        initialCoords={shopFormData.location}
        onConfirm={(pickedAddress, pickedCoords) => {
          setShopFormData((prev) => ({
            ...prev,
            address: pickedAddress || prev.address,
            location: {
              lat: Number(pickedCoords.lat.toFixed(6)),
              lng: Number(pickedCoords.lng.toFixed(6)),
            },
          }));
          setIsShopMapPickerOpen(false);
        }}
      />
    </div>
  );
};

export default Admin;
