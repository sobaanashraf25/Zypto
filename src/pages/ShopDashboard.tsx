import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  collection, query, where, onSnapshot, doc, updateDoc, 
  getDocs, addDoc, deleteDoc, serverTimestamp, orderBy, limit,
  writeBatch, increment
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAppContext } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Package, CheckCircle, Clock, MapPin, LogOut, Store, 
  RefreshCw, ChevronRight, XCircle, BarChart3, TrendingUp, 
  DollarSign, ShoppingBag, Plus, Search, Edit3, Trash2, 
  ArrowUpRight, ArrowDownRight, Bell, Settings, Image as ImageIcon,
  Check, X, AlertTriangle, Download, Upload, Eye, EyeOff, Loader2,
  Star, MessageSquare, History, Wallet, BellRing, Minus, Truck, Shield, ShieldCheck
} from 'lucide-react';
import { Order, OrderStatus, Shop, FoodItem, Category } from '../types';
import { toast } from 'sonner';
import { updateOrderStatusWithInventorySync } from '../lib/inventory';
import { formatTime, formatDate, safeGetDate } from '../lib/dateUtils';
import { sendOrderUpdateEmail } from '../services/emailService';
import { uploadImageToImgbb } from '../services/imgbbService';
import { normalizeImageUrl, getImageLinkIssue } from '../lib/imageQuality';
import { useBackHandler } from '../lib/backHandler';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

// --- Sub-Components ---

const StatCard = ({ title, value, icon: Icon, color, trend }: any) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className="bg-white p-6 rounded-[2.5rem] shadow-sm border border-gray-100 flex flex-col gap-4 relative overflow-hidden group"
  >
    <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-5 group-hover:scale-150 transition-transform duration-700`} style={{ backgroundColor: color }} />
    <div className="flex items-center justify-between">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center`} style={{ backgroundColor: `${color}10`, color }}>
        <Icon size={24} />
      </div>
      {trend && (
        <span className={`text-[10px] font-black px-2 py-1 rounded-full flex items-center gap-1 ${trend > 0 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
          {trend > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(trend)}%
        </span>
      )}
    </div>
    <div>
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">{title}</p>
      <h3 className="text-2xl font-black text-gray-900 italic tracking-tight">{value}</h3>
    </div>
  </motion.div>
);

const ProductModal = ({ isOpen, onClose, onSave, product, categories }: any) => {
  const [formData, setFormData] = useState<any>(
    product || {
      name: '',
      description: '',
      price: 0,
      stock: 10,
      unit: '1 kg',
      categoryId: categories[0]?.id || '',
      subCategory: '',
      image: '',
      gallery: [],
      extras: [],
      variants: [],
      available: true,
      isBestSeller: false
    }
  );

  const [newExtra, setNewExtra] = useState({ name: '', price: 0 });
  const [newVariant, setNewVariant] = useState({ name: '', price: 0 });
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isUploadingMain, setIsUploadingMain] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  const handleMainUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      setIsUploadingMain(true);
      const url = await uploadImageToImgbb(file);
      setFormData((prev: any) => ({ ...prev, image: url }));
      toast.success('Product image uploaded');
    } catch (err: any) {
      toast.error(err?.message || 'Could not upload image');
    } finally {
      setIsUploadingMain(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      setIsUploadingGallery(true);
      const url = await uploadImageToImgbb(file);
      setFormData((prev: any) => ({ ...prev, gallery: [...(prev.gallery || []), url] }));
      toast.success('Gallery photo added');
    } catch (err: any) {
      toast.error(err?.message || 'Could not upload image');
    } finally {
      setIsUploadingGallery(false);
    }
  };

  const mainImageIssue = getImageLinkIssue(formData.image || '');
  const galleryInputIssue = getImageLinkIssue(newGalleryUrl || '');

  useBackHandler(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-0">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl relative z-10 overflow-hidden"
      >
        <div className="px-8 pt-8 pb-6 bg-gray-50/50 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-gray-900 uppercase italic">
              {product ? 'Edit Product' : 'Add New Product'}
            </h3>
            <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors"><X size={20} /></button>
          </div>
        </div>
        
        <div className="p-8 space-y-8 max-h-[75vh] overflow-y-auto no-scrollbar">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Product Name</label>
              <input 
                type="text" 
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                placeholder="e.g. Fresh Tomatoes"
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Unit (e.g. 1 kg, 500 ml)</label>
              <input 
                type="text" 
                value={formData.unit}
                onChange={e => setFormData({...formData, unit: e.target.value})}
                placeholder="e.g. 1 kg"
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Description</label>
            <textarea 
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              rows={3}
              placeholder="Tell customers more about this item..."
              className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Price (₹)</label>
              <input 
                type="number" 
                value={formData.price}
                onChange={e => setFormData({...formData, price: Number(e.target.value)})}
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Category</label>
              <select 
                value={formData.categoryId}
                onChange={e => setFormData({...formData, categoryId: e.target.value})}
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm appearance-none"
              >
                {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Sub-Category (Optional)</label>
              <input 
                type="text" 
                value={formData.subCategory}
                onChange={e => setFormData({...formData, subCategory: e.target.value})}
                placeholder="e.g. Vegetables"
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 font-bold outline-none focus:border-primary/20 transition-all text-sm"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-8 py-2">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setFormData({...formData, isBestSeller: !formData.isBestSeller})}
                className={`w-12 h-6 rounded-full relative transition-all duration-300 ${formData.isBestSeller ? 'bg-amber-500' : 'bg-gray-200'}`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 ${formData.isBestSeller ? 'right-1' : 'left-1'}`} />
              </button>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Best Seller</span>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setFormData({...formData, available: !formData.available})}
                className={`w-12 h-6 rounded-full relative transition-all duration-300 ${formData.available ? 'bg-green-500' : 'bg-gray-200'}`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 ${formData.available ? 'right-1' : 'left-1'}`} />
              </button>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Available for Order</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Main Image (Link or Local Upload)
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                placeholder="Paste Google / direct image link or upload..."
                value={formData.image}
                onChange={e => setFormData({ ...formData, image: e.target.value })}
                onBlur={e => {
                  const cleaned = normalizeImageUrl(e.target.value);
                  if (cleaned !== e.target.value) {
                    setFormData({ ...formData, image: cleaned });
                  }
                }}
                className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-2xl p-3.5 font-bold outline-none focus:border-[#FFCE00] text-sm"
              />
              <label
                className="w-12 h-12 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                title="Upload from device"
              >
                {isUploadingMain ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleMainUpload}
                  disabled={isUploadingMain}
                />
              </label>
              {formData.image ? (
                <img
                  src={normalizeImageUrl(formData.image)}
                  alt="Preview"
                  className="w-12 h-12 rounded-2xl object-cover border border-gray-200 shrink-0 bg-gray-50"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-dashed border-gray-200 flex items-center justify-center text-gray-300 shrink-0">
                  <ImageIcon size={18} />
                </div>
              )}
            </div>
            {mainImageIssue && (
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                <span>{mainImageIssue}</span>
              </p>
            )}
          </div>

          {/* Gallery */}
          <div className="space-y-3">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Gallery Images (Link or Upload)
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                placeholder="Paste Google / direct image URL"
                value={newGalleryUrl}
                onChange={e => setNewGalleryUrl(e.target.value)}
                onBlur={e => {
                  const cleaned = normalizeImageUrl(e.target.value);
                  if (cleaned !== e.target.value) setNewGalleryUrl(cleaned);
                }}
                className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2.5 text-xs font-bold outline-none"
              />
              <label
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 p-2.5 rounded-xl cursor-pointer shrink-0 flex items-center justify-center"
                title="Upload gallery photo"
              >
                {isUploadingGallery ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleGalleryUpload}
                  disabled={isUploadingGallery}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const cleaned = normalizeImageUrl(newGalleryUrl);
                  if (cleaned) {
                    setFormData({ ...formData, gallery: [...(formData.gallery || []), cleaned] });
                    setNewGalleryUrl('');
                  }
                }}
                className="bg-[#131313] text-[#FFCE00] px-4 py-2.5 rounded-xl text-[10px] font-black uppercase shrink-0"
              >
                Add
              </button>
            </div>
            {galleryInputIssue && (
              <p className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {galleryInputIssue}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {formData.gallery?.map((url: string, i: number) => (
                <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-100 group">
                  <img src={normalizeImageUrl(url)} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        gallery: formData.gallery.filter((_: any, idx: number) => idx !== i),
                      })
                    }
                    className="absolute inset-0 bg-red-500/80 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Extras */}
          <div className="space-y-4">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Extras (Optional)</label>
            <div className="flex gap-2">
              <input 
                placeholder="Name"
                value={newExtra.name}
                onChange={e => setNewExtra({...newExtra, name: e.target.value})}
                className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-bold"
              />
              <input 
                type="number"
                placeholder="₹"
                value={newExtra.price || ''}
                onChange={e => setNewExtra({...newExtra, price: Number(e.target.value)})}
                className="w-20 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-bold"
              />
              <button 
                onClick={() => {
                  if (newExtra.name) {
                    setFormData({...formData, extras: [...(formData.extras || []), { ...newExtra, id: Date.now().toString() }]});
                    setNewExtra({ name: '', price: 0 });
                  }
                }}
                className="bg-gray-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.extras?.map((extra: any, i: number) => (
                <div key={i} className="bg-gray-100 px-3 py-1 rounded-full flex items-center gap-2">
                  <span className="text-[10px] font-black text-gray-600 uppercase">{extra.name} (₹{extra.price})</span>
                  <button onClick={() => setFormData({...formData, extras: formData.extras.filter((_: any, idx: number) => idx !== i)})} className="text-red-500"><X size={12} /></button>
                </div>
              ))}
            </div>
          </div>

          {/* Variants */}
          <div className="space-y-4">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Variants (e.g. Half/Full)</label>
            <div className="flex gap-2">
              <input 
                placeholder="Name"
                value={newVariant.name}
                onChange={e => setNewVariant({...newVariant, name: e.target.value})}
                className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-bold"
              />
              <input 
                type="number"
                placeholder="₹"
                value={newVariant.price || ''}
                onChange={e => setNewVariant({...newVariant, price: Number(e.target.value)})}
                className="w-20 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-xs font-bold"
              />
              <button 
                onClick={() => {
                  if (newVariant.name) {
                    setFormData({...formData, variants: [...(formData.variants || []), { ...newVariant, id: Date.now().toString() }]});
                    setNewVariant({ name: '', price: 0 });
                  }
                }}
                className="bg-gray-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.variants?.map((v: any, i: number) => (
                <div key={i} className="bg-gray-100 px-3 py-1 rounded-full flex items-center gap-2">
                  <span className="text-[10px] font-black text-gray-600 uppercase">{v.name} (₹{v.price})</span>
                  <button onClick={() => setFormData({...formData, variants: formData.variants.filter((_: any, idx: number) => idx !== i)})} className="text-red-500"><X size={12} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-8 bg-gray-50/50 border-t border-gray-100 flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-gray-400 hover:bg-white transition-all"
          >
            Cancel
          </button>
          <button 
            onClick={() => {
              onSave({
                ...formData,
                image: normalizeImageUrl(formData.image || ''),
                gallery: (formData.gallery || []).map((u: string) => normalizeImageUrl(u)).filter(Boolean),
              });
            }}
            className="flex-1 bg-[#FFCE00] hover:bg-[#F2C200] text-[#131313] py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all"
          >
            {product ? 'Update Item' : 'Add to Catalog'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main Component ---

const ShopDashboard: React.FC = () => {
  const { user, profile, categories, shopSettings } = useAppContext();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [shopProducts, setShopProducts] = useState<FoodItem[]>([]);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [shopData, setShopData] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<'orders' | 'products' | 'dashboard'>('dashboard');
  const [orderTab, setOrderTab] = useState<'pending' | 'completed'>('pending');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<FoodItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Real-time audio notification
  const notificationSound = useRef<HTMLAudioElement | null>(null);
  const prevOrdersCount = useRef(0);

  useEffect(() => {
    notificationSound.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3');
  }, []);

  useEffect(() => {
    if (!loading && (!user || profile?.role !== 'shop')) {
      navigate('/login');
    }
  }, [user, profile, loading, navigate]);

  useEffect(() => {
    // Safety timeout to prevent infinite loading screen
    const safetyTimeout = setTimeout(() => {
      if (loading) {
        console.warn('ShopDashboard: Safety timeout reached, forcing loading false');
        setLoading(false);
      }
    }, 10000);

    if (!profile?.shopId) {
      if (!loading) {
        setLoading(false);
        clearTimeout(safetyTimeout);
      }
      return;
    }

    // Orders Listener
    const ordersQ = query(
      collection(db, 'orders'),
      where('shopId', '==', profile.shopId)
    );

    const unsubOrders = onSnapshot(ordersQ, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      
      ordersData.sort((a, b) => safeGetDate(b.createdAt).getTime() - safeGetDate(a.createdAt).getTime());
      
      // Play sound for new orders
      const pendingCount = ordersData.filter(o => o.status === 'pending').length;
      if (pendingCount > prevOrdersCount.current) {
        notificationSound.current?.play().catch(e => console.log('Audio disabled by browser'));
        toast.info('New Order Received!', { icon: <BellRing className="text-primary" /> });
      }
      prevOrdersCount.current = pendingCount;
      
      setOrders(ordersData);
      setLoading(false);
    }, (error) => {
      console.error('Orders snapshot error:', error);
      toast.error('Failed to load orders. Check permissions.');
      setLoading(false);
    });

    // Products Listener
    const productsQ = query(
      collection(db, 'foodItems'),
      where('shopId', '==', profile.shopId)
    );

    const unsubProducts = onSnapshot(productsQ, (snapshot) => {
      setShopProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodItem)));
    }, (error) => {
      console.error('Products snapshot error:', error);
    });

    // Shop Details Listener
    const unsubShop = onSnapshot(doc(db, 'shops', profile.shopId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as Shop;
        setShopData({ id: docSnap.id, ...data });
        
        // Session check
        const currentSessionId = localStorage.getItem('shop_session_id');
        if (data.activeSessionId && currentSessionId && data.activeSessionId !== currentSessionId) {
          toast.info('Logged out: Account active on another device');
          handleLogout();
        }
      }
    }, (error) => {
      console.error('Shop data snapshot error:', error);
    });

    return () => {
      unsubOrders();
      unsubProducts();
      unsubShop();
    };
  }, [profile?.shopId]);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const order = orders.find(o => o.id === orderId);
      const extraFields: Record<string, any> = {};
      if (status === 'accepted') {
        extraFields.acceptedAt = new Date().toISOString();
      }

      await updateOrderStatusWithInventorySync(orderId, status, extraFields);
      
      // Email & shop-owner WhatsApp notification for status update
      const shopOwnerPhone = order?.shopPhone || shopData?.phone || shopSettings?.shopPhone || '';
      if (order && shopSettings?.emailNotificationsEnabled !== false && (order.userEmail || order.shopEmail || order.adminEmail || shopOwnerPhone)) {
        sendOrderUpdateEmail(
          order.userEmail || '',
          { ...order, shopPhone: shopOwnerPhone },
          status,
          shopData?.name || shopSettings?.shopName || 'Zypto',
          shopSettings?.logoImage
        ).catch(err => {
          console.error('Failed to send status update notification:', err);
        });
      }

      toast.success(`Order marked as ${status}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleSaveProduct = async (data: Partial<FoodItem>) => {
    try {
      const finalData = {
        ...data,
        available: data.stock !== undefined ? data.stock > 0 : data.available
      };
      
      if (editingProduct) {
        await updateDoc(doc(db, 'foodItems', editingProduct.id), finalData);
        toast.success('Product updated');
      } else {
        const newProduct = {
          ...finalData,
          shopId: profile?.shopId,
          createdAt: serverTimestamp(),
          rating: 4.5,
          reviewsCount: 0
        };
        await addDoc(collection(db, 'foodItems'), newProduct);
        toast.success('Product added to catalog');
      }
      setIsProductModalOpen(false);
      setEditingProduct(null);
    } catch (error) {
      toast.error('Operation failed');
    }
  };

  const toggleShopStatus = async () => {
    if (!shopData) return;
    try {
      await updateDoc(doc(db, 'shops', shopData.id), { isOpen: !shopData.isOpen });
      toast.success(`Shop is now ${!shopData.isOpen ? 'OPEN' : 'CLOSED'}`);
    } catch (error) {
      toast.error('Failed to update shop status');
    }
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!Array.isArray(json)) throw new Error('Invalid format. Expected an array.');

        const batch = writeBatch(db);
        json.forEach(item => {
          const newDocRef = doc(collection(db, 'foodItems'));
          batch.set(newDocRef, {
            ...item,
            shopId: profile?.shopId,
            createdAt: new Date().toISOString(),
            rating: item.rating || 4.5,
            reviewsCount: 0,
            available: true
          });
        });

        await batch.commit();
        toast.success(`Successfully uploaded ${json.length} products`);
      } catch (err) {
        toast.error('Failed to parse file. Ensure it is a valid JSON array.');
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await deleteDoc(doc(db, 'foodItems', id));
      toast.success('Product deleted');
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('shop_session_id');
      await auth.signOut();
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error('Logout failed');
    }
  };

  // --- Derived Items ---
  const pendingOrders = orders.filter(o => !['delivered', 'cancelled', 'declined'].includes(o.status));
  const completedOrders = orders.filter(o => ['delivered', 'cancelled', 'declined'].includes(o.status));

  const [filterType, setFilterType] = useState<'all' | 'low-stock'>('all');

  const filteredProducts = shopProducts.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         p.categoryId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterType === 'all' || (p.stock !== undefined && p.stock < 5);
    return matchesSearch && matchesFilter;
  });

  const updateProductStock = async (productId: string, newStock: number) => {
    try {
      await updateDoc(doc(db, 'foodItems', productId), { 
        stock: newStock,
        available: newStock > 0
      });
      toast.success('Stock updated');
    } catch (error) {
      toast.error('Failed to update stock');
    }
  };

  const stats = {
    revenue: orders.filter(o => o.status === 'delivered').reduce((acc, o) => acc + o.total, 0),
    totalOrders: orders.length,
    growth: 12.5,
    topProducts: Array.from(new Set(orders.flatMap(o => o.items.map(i => i.name)))).slice(0, 3)
  };

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const salesData = (() => {
    const today = new Date();
    const buckets: Array<{ key: string; name: string; sales: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      buckets.push({ key, name: dayNames[d.getDay()], sales: 0 });
    }
    for (const o of orders) {
      if (o.status !== 'delivered') continue;
      const dt = safeGetDate(o.createdAt);
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
      const bucket = buckets.find((b) => b.key === key);
      if (bucket) bucket.sales += Number(o.total) || 0;
    }
    return buckets.map(({ name, sales }) => ({ name, sales: Math.round(sales) }));
  })();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 text-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="mb-6"
        >
          <RefreshCw size={48} className="text-primary" />
        </motion.div>
        <h2 className="text-xl font-black text-gray-900 uppercase italic">Initializing Dashboard</h2>
        <p className="text-sm font-medium text-gray-500 mt-2">Connecting to secure store server...</p>
      </div>
    );
  }

  if (!profile?.shopId && profile?.role === 'shop') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white p-10 rounded-[3rem] shadow-xl border border-gray-100 flex flex-col items-center gap-6">
          <div className="w-24 h-24 bg-red-50 rounded-[2.5rem] flex items-center justify-center text-red-500">
            <AlertTriangle size={48} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900 mb-2 uppercase italic">Account Not Ready</h1>
            <p className="text-sm font-medium text-gray-500 leading-relaxed">Your account isn't linked to an active shop. Contact support to onboard your store.</p>
          </div>
          <button onClick={() => window.location.href = '/'} className="w-full bg-primary text-white py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all">Back to Home</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col sm:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden sm:flex w-72 bg-white border-r border-gray-100 flex-col sticky top-0 h-screen z-20">
        <div className="p-8 pb-10">
          <h1 className="text-2xl font-black text-gray-900 italic tracking-tighter flex items-center gap-3">
            <img src="/zypto-logo.png" alt="Zypto" className="w-11 h-11 rounded-full object-contain shadow-sm" />
            ZYPTO<span className="text-primary">SHOP</span>
          </h1>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.4em] mt-2 ml-1">Merchant Panel</p>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          {[
            { id: 'dashboard', label: 'Overview', icon: BarChart3 },
            { id: 'orders', label: 'My Orders', icon: ShoppingBag, count: pendingOrders.length },
            { id: 'products', label: 'My Products', icon: Package }
          ].map((item: any) => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all duration-300 group ${activeSection === item.id ? 'bg-primary text-white shadow-xl shadow-primary/20' : 'text-gray-400 hover:bg-gray-50 hover:text-gray-900'}`}
            >
              <div className="flex items-center gap-4">
                <item.icon size={20} className={activeSection === item.id ? '' : 'group-hover:scale-110 transition-transform'} />
                <span className="text-sm font-black uppercase tracking-widest">{item.label}</span>
              </div>
              {item.count ? (
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${activeSection === item.id ? 'bg-white text-primary' : 'bg-primary text-white'}`}>
                  {item.count}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="p-8 border-t border-gray-50">
          <div className="flex items-center gap-4 group cursor-pointer" onClick={handleLogout}>
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500 group-hover:bg-red-500 group-hover:text-white transition-all shadow-sm">
              <LogOut size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black text-gray-900 group-hover:text-red-600 transition-colors truncate uppercase">{shopData?.name || profile?.name || 'Sign Out'}</p>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest truncate">{shopData?.username || 'Branch Manager'}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 sm:p-12 pb-32 sm:pb-12 max-w-6xl mx-auto w-full">
        {/* Mobile Header */}
        <div
          className="sm:hidden flex items-center justify-between mb-8"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div className="flex items-center gap-3">
            <img src="/zypto-logo.png" alt="Zypto" className="w-10 h-10 rounded-xl object-cover shadow-sm" />
            <div>
              <h1 className="text-xl font-black text-gray-900 italic tracking-tighter leading-none">ZYPTO SHOP</h1>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.25em] mt-0.5">{activeSection}</p>
            </div>
          </div>
          <button className="w-12 h-12 bg-white rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center text-gray-400">
            <Bell size={20} />
          </button>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-5 duration-700">
          {/* Dashboard View */}
          {activeSection === 'dashboard' && (
            <div className="space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <h2 className="text-3xl font-black text-gray-900 uppercase italic leading-none">Store Overview</h2>
                  <p className="text-sm font-medium text-gray-500 mt-2 flex items-center gap-2">
                    <MapPin size={14} className="text-primary" /> {shopData?.address || 'Loading store location...'}
                  </p>
                </div>
                <div className="flex items-center gap-4 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm self-start">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all ${shopData?.isOpen ? 'text-green-600' : 'text-red-500'}`}>
                    {shopData?.isOpen ? 'Store is LIVE' : 'Store is Closed'}
                  </span>
                  <button 
                    onClick={toggleShopStatus}
                    className={`w-12 h-6 rounded-full relative transition-all duration-500 ${shopData?.isOpen ? 'bg-green-500' : 'bg-gray-200'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-500 ${shopData?.isOpen ? 'right-1' : 'left-1'}`} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Today's Revenue" value={`₹${stats.revenue}`} icon={DollarSign} color="#FFD700" />
                <StatCard title="Active Orders" value={pendingOrders.length} icon={ShoppingBag} color="#FF4D00" />
                <StatCard title="Total Sold" value={stats.totalOrders} icon={Package} color="#4D00FF" />
                <StatCard title="Rating" value={shopData?.rating?.toFixed(1) || '4.5'} icon={Star} color="#00C853" />
              </div>

              <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-gray-100">
                <h3 className="text-xl font-black text-gray-900 uppercase italic mb-6">Top Selling Items</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {stats.topProducts.map((pName, idx) => (
                    <div key={idx} className="flex items-center justify-between p-6 bg-gray-50/50 rounded-2xl border border-gray-50 hover:border-primary/20 transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center font-black text-primary border border-gray-100 group-hover:scale-110 transition-transform">{idx + 1}</div>
                        <span className="text-sm font-black text-gray-900">{pName}</span>
                      </div>
                      <TrendingUp size={16} className="text-green-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  ))}
                  {stats.topProducts.length === 0 && (
                     <p className="col-span-full text-center py-10 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                       No products sold yet
                     </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Orders View */}
          {activeSection === 'orders' && (
            <div className="space-y-8 max-w-4xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <h2 className="text-3xl font-black text-gray-900 uppercase italic leading-none">Order Management</h2>
                  <p className="text-sm font-medium text-gray-500 mt-2">Real-time incoming orders from your area</p>
                </div>
                <div className="flex p-2 bg-white rounded-2xl border border-gray-100 shadow-sm items-center gap-2">
                  <button 
                    onClick={() => setOrderTab('pending')}
                    className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${orderTab === 'pending' ? 'bg-primary text-white shadow-lg' : 'text-gray-400 hover:text-gray-900'}`}
                  >
                    Active ({pendingOrders.length})
                  </button>
                  <button 
                    onClick={() => setOrderTab('completed')}
                    className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${orderTab === 'completed' ? 'bg-primary text-white shadow-lg' : 'text-gray-400 hover:text-gray-900'}`}
                  >
                    History ({completedOrders.length})
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {(orderTab === 'pending' ? pendingOrders : completedOrders).length === 0 ? (
                  <div className="bg-white p-20 rounded-[3rem] border-2 border-dashed border-gray-100 flex flex-col items-center justify-center text-center opacity-50">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-gray-300 mb-4 animate-pulse">
                      <ShoppingBag size={32} />
                    </div>
                    <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Quiet moment... Stay ready!</p>
                  </div>
                ) : (
                  (orderTab === 'pending' ? pendingOrders : completedOrders).map((order) => (
                    <motion.div 
                      key={order.id}
                      layout
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="bg-white p-8 rounded-[3rem] shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-8 relative group overflow-hidden"
                    >
                      {order.status === 'pending' && <div className="absolute left-0 top-0 bottom-0 w-2 bg-primary animate-pulse" />}
                      
                      <div className="flex-1 space-y-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-3">
                              <h4 className="text-lg font-black text-gray-900 italic">#{order.id.slice(-6).toUpperCase()}</h4>
                              <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${
                                order.status === 'pending' ? 'bg-primary/10 text-primary border border-primary/20 animate-pulse' :
                                order.status === 'accepted' ? 'bg-blue-50 text-blue-600' :
                                order.status === 'preparing' ? 'bg-orange-50 text-orange-600' :
                                order.status === 'at-store' ? 'bg-purple-50 text-purple-600' :
                                order.status === 'packed' ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-100 text-gray-500'
                              }`}>
                                {order.status}
                              </span>
                            </div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1 flex items-center gap-2">
                              <Clock size={12} /> {formatTime(order.createdAt)} • {order.items.length} items
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Customer</p>
                            <p className="text-sm font-black text-gray-900">{order.userName || 'Anonymous'}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-gray-50/50 p-4 rounded-2xl border border-gray-50 text-sm">
                              <div className="flex items-center gap-3">
                                <span className="w-8 h-8 flex items-center justify-center bg-white rounded-lg border border-gray-100 font-black text-primary text-xs">{item.quantity}x</span>
                                <span className="font-bold text-gray-700">{item.name}</span>
                              </div>
                              <span className="font-black text-gray-400">₹{item.price * item.quantity}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="sm:w-64 bg-gray-50/50 p-8 rounded-[2.5rem] border border-gray-100 flex flex-col justify-between gap-6">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Payment</p>
                            <span className="text-[9px] font-black uppercase text-green-600 bg-green-50 px-2 py-0.5 rounded-lg border border-green-100">Paid</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total</p>
                            <p className="text-xl font-black text-primary italic leading-none">₹{order.total}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {order.status === 'pending' && (
                            <div className="grid grid-cols-2 gap-2">
                              <button 
                                onClick={() => updateOrderStatus(order.id, 'accepted')}
                                className="bg-primary text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all text-center"
                              >
                                Accept
                              </button>
                              <button 
                                onClick={() => updateOrderStatus(order.id, 'declined')}
                                className="bg-white text-red-500 py-4 rounded-xl font-black text-[10px] uppercase tracking-widest border border-red-100 active:scale-95 transition-all"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                           {order.status === 'accepted' && (
                            <button 
                              onClick={() => updateOrderStatus(order.id, 'preparing')}
                              className="w-full bg-blue-600 text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-blue-100 active:scale-95"
                            >
                              Start Preparing
                            </button>
                          )}
                          {(order.status === 'preparing' || order.status === 'at-store') && (
                            <div className="space-y-3">
                              {order.status === 'at-store' && (
                                <div className="text-center py-2 bg-purple-50 text-purple-600 rounded-lg border border-purple-100 flex items-center justify-center gap-2">
                                  <Truck size={12} className="animate-bounce" />
                                  <span className="text-[9px] font-black uppercase">Rider Arrived</span>
                                </div>
                              )}
                              <button 
                                onClick={() => updateOrderStatus(order.id, 'packed')}
                                className="w-full bg-orange-600 text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-orange-100 active:scale-95"
                              >
                                Order Packed
                              </button>
                            </div>
                          )}
                          {order.status === 'packed' && (
                            <div className="text-center py-4 bg-white rounded-xl border border-dashed border-gray-200">
                               <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] animate-pulse">
                                 {order.deliveryPartnerId ? 'Waiting for Pickup' : 'Waiting for Rider'}
                               </p>
                               {order.deliveryPartnerName && (
                                 <p className="text-[9px] font-bold text-primary mt-1">Rider: {order.deliveryPartnerName}</p>
                               )}
                            </div>
                          )}
                          {order.status === 'out-for-delivery' && (
                            <div className="space-y-4">
                              <div className="text-center py-4 bg-blue-50 rounded-xl border border-blue-100">
                                <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em]">In Transit</p>
                                {order.deliveryPartnerName && (
                                  <p className="text-[9px] font-bold text-blue-500 mt-1">Rider: {order.deliveryPartnerName}</p>
                                )}
                              </div>
                              <div className="pt-4 border-t border-gray-100 space-y-4">
                                <div className="flex items-center gap-2">
                                  <Shield size={14} className="text-primary" />
                                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Merchant Forced Completion</span>
                                </div>
                                <div className="space-y-4">
                                  <div className="flex items-center gap-3 bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-4 focus-within:border-primary transition-all shadow-inner group">
                                    <ShieldCheck size={24} className="text-primary group-focus-within:animate-bounce" />
                                    <input 
                                      type="tel"
                                      placeholder="ENTER 4-DIGIT DELIVERY OTP"
                                      value={otpInputs[order.id] || ''}
                                      onChange={(e) => setOtpInputs({ ...otpInputs, [order.id]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                                      className="flex-1 bg-transparent font-black text-lg tracking-[0.4em] outline-none placeholder:text-[10px] placeholder:tracking-normal placeholder:font-black placeholder:text-gray-300"
                                    />
                                  </div>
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
                                    disabled={(otpInputs[order.id] || '').length < 4}
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-green-600/20 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                                  >
                                    Verify & Complete
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Products View */}
          {activeSection === 'products' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <h2 className="text-3xl font-black text-gray-900 uppercase italic leading-none">Your Catalog</h2>
                  <p className="text-sm font-medium text-gray-500 mt-2">Manage pricing, inventory and availability</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => {
                      setEditingProduct(null);
                      setIsProductModalOpen(true);
                    }}
                    className="flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all"
                  >
                    <Plus size={16} /> Add Product
                  </button>
                  <label className="p-4 bg-white rounded-2xl shadow-sm border border-gray-100 text-gray-400 hover:text-gray-900 transition-colors cursor-pointer">
                    <Upload size={20} />
                    <input type="file" accept=".json" onChange={handleBulkUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Toolbar */}
              <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
                <div className="flex-1 flex items-center gap-4 bg-gray-50 px-6 py-3 rounded-2xl border border-gray-100 focus-within:border-primary/20 transition-all">
                  <Search size={18} className="text-gray-300" />
                  <input 
                    type="text" 
                    placeholder="Search by name or category..." 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="bg-transparent flex-1 font-bold outline-none text-sm placeholder:text-gray-400"
                  />
                </div>
                <div className="hidden sm:flex items-center gap-2">
                   <button 
                     onClick={() => setFilterType('all')}
                     className={`px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filterType === 'all' ? 'bg-primary text-white shadow-lg' : 'bg-gray-50 text-gray-400 hover:text-gray-900'}`}
                   >
                     All
                   </button>
                   <button 
                     onClick={() => setFilterType('low-stock')}
                     className={`px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filterType === 'low-stock' ? 'bg-red-500 text-white shadow-lg' : 'bg-white border border-gray-100 text-gray-400 hover:text-red-500'}`}
                   >
                     Stock Low
                   </button>
                </div>
              </div>

              {/* Products List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredProducts.length === 0 ? (
                  <div className="col-span-full py-20 bg-white rounded-[3rem] border border-gray-100 flex flex-col items-center gap-4 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-300">
                      <Search size={32} />
                    </div>
                    <div>
                       <h3 className="text-lg font-black text-gray-900 italic uppercase">No Products Found</h3>
                       <p className="text-xs font-medium text-gray-500 mt-1">Try broadening your search or add a new item.</p>
                    </div>
                  </div>
                ) : (
                  filteredProducts.map((product) => (
                    <motion.div 
                      key={product.id}
                      className="bg-white group rounded-[2.5rem] p-6 shadow-sm border border-gray-100 hover:shadow-xl hover:shadow-gray-200/50 transition-all duration-500"
                    >
                      <div className="aspect-square bg-gray-50 rounded-[2rem] overflow-hidden mb-6 relative">
                        <img 
                          src={product.image} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute top-4 right-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 translate-x-4 group-hover:translate-x-0 transition-all duration-500">
                          <button 
                            onClick={() => {
                              setEditingProduct(product);
                              setIsProductModalOpen(true);
                            }}
                            className="p-3 bg-white/90 backdrop-blur-md rounded-xl text-blue-600 shadow-xl"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button 
                            onClick={() => handleDeleteProduct(product.id)}
                            className="p-3 bg-white/90 backdrop-blur-md rounded-xl text-red-500 shadow-xl"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        {product.stock < 5 && (
                          <div className="absolute top-4 left-4">
                            <span className="bg-red-500 text-white text-[8px] font-black uppercase px-2 py-1 rounded-lg">Low Stock</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] font-black text-primary uppercase tracking-widest">{categories.find(c => c.id === product.categoryId)?.name || 'Grocery'}</p>
                          <h4 className="text-lg font-black text-gray-900 truncate mt-1">{product.name}</h4>
                        </div>
                        <div className="flex items-center justify-between py-4 border-y border-gray-50">
                          <div>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Price</p>
                            <p className="text-xl font-black text-gray-900 italic leading-none">₹{product.price}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Stock</p>
                            <div className="flex items-center gap-2 justify-end mt-1">
                              <button 
                                onClick={() => updateProductStock(product.id, Math.max(0, product.stock - 1))}
                                className="w-6 h-6 bg-gray-50 rounded-lg flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors border border-gray-100"
                              >
                                <Minus size={12} />
                              </button>
                              <p className={`text-sm font-black italic leading-none min-w-[3ch] text-center ${product.stock < 5 ? 'text-red-500' : 'text-gray-900'}`}>{product.stock}</p>
                              <button 
                                onClick={() => updateProductStock(product.id, product.stock + 1)}
                                className="w-6 h-6 bg-gray-50 rounded-lg flex items-center justify-center text-gray-400 hover:bg-green-50 hover:text-green-500 transition-colors border border-gray-100"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">{product.unit || 'units'}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2">
                           <div className="flex items-center gap-1">
                             <div className={`w-3 h-3 rounded-full ${product.available ? 'bg-green-500' : 'bg-gray-300'}`} />
                             <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{product.available ? 'Visible' : 'Hidden'}</span>
                           </div>
                           <button 
                             onClick={() => updateDoc(doc(db, 'foodItems', product.id), { available: !product.available })}
                             className={`p-2 rounded-xl text-gray-400 hover:text-primary transition-colors`}
                           >
                             {product.available ? <Eye size={18} /> : <EyeOff size={18} />}
                           </button>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Nav */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-6 grid grid-cols-3 z-50 rounded-t-[2rem] shadow-2xl shadow-black/10">
        {[
          { id: 'dashboard', icon: BarChart3 },
          { id: 'orders', icon: ShoppingBag },
          { id: 'products', icon: Package }
        ].map((item: any) => (
          <button
            key={item.id}
            onClick={() => setActiveSection(item.id)}
            className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${activeSection === item.id ? 'text-primary scale-110' : 'text-gray-300'}`}
          >
            <item.icon size={20} strokeWidth={activeSection === item.id ? 3 : 2} />
          </button>
        ))}
      </nav>

      {/* Modals */}
      <AnimatePresence>
        {isProductModalOpen && (
          <ProductModal 
            isOpen={isProductModalOpen} 
            onClose={() => {
              setIsProductModalOpen(false);
              setEditingProduct(null);
            }} 
            onSave={handleSaveProduct}
            product={editingProduct}
            categories={categories}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default ShopDashboard;
