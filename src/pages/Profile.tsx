import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { formatDate, formatTime, safeGetDate } from '../lib/dateUtils';
import PageTutorial from '../components/PageTutorial';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { isAdminPanelAllowed, isDeliveryPortalAllowed, isShopPortalAllowed } from '../config';
import { uploadImageToImgbb } from '../services/imgbbService';
import { LocationPickerModal } from '../components/maps/LocationPickerModal';
import {
  User,
  MapPin,
  ShoppingBag,
  Heart,
  Settings,
  LogOut,
  ChevronRight,
  Star,
  ShieldCheck,
  Edit3,
  Save,
  Truck,
  Info,
  PhoneCall,
  Bell,
  Gift,
  Code2,
  Smartphone,
  Instagram,
  Store,
  Camera,
  RefreshCw,
  Zap,
} from 'lucide-react';

const Profile = () => {
  const { profile, user, isAdmin, isShop, isDelivery, updateProfile, updateUserLocation, userLocation, orders, hasGoldSubscription, buySubscription } = useAppContext();
  const navigate = useNavigate();
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [address, setAddress] = useState(profile?.address || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (profile?.address && !isEditingAddress) {
      setAddress(profile.address);
    }
    if (profile?.phone && !isEditingPhone) {
      setPhone(profile.phone);
    }
  }, [profile?.address, profile?.phone, isEditingAddress, isEditingPhone]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;

    if (file.size > 4 * 1024 * 1024) {
      toast.error('Image must be less than 4MB');
      return;
    }

    try {
      setIsUploading(true);
      const url = await uploadImageToImgbb(file);
      await updateProfile({ photoURL: url });
      toast.success('Profile picture updated!');
    } catch {
      toast.error('Failed to upload photo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success('Logged out successfully');
      // No window.location.href here to avoid full reload/splash screen
      navigate('/login');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  const handleSaveAddress = async () => {
    await updateProfile({ address });
    setIsEditingAddress(false);
    toast.success('Address saved', { id: 'profile-toast' });
  };

  const handleSavePhone = async () => {
    await updateProfile({ phone });
    setIsEditingPhone(false);
    toast.success('Phone number saved', { id: 'profile-toast' });
  };

  const stats = React.useMemo(() => {
    const sorted = [...orders].sort((a, b) => safeGetDate(b.createdAt).getTime() - safeGetDate(a.createdAt).getTime());
    return {
      totalOrders: orders.length,
      totalSpent: orders.reduce((acc, o) => acc + o.total, 0),
      recentOrders: sorted.slice(0, 3)
    };
  }, [orders]);

  const menuItems = [
    ...(isAdmin && isAdminPanelAllowed() ? [{ icon: ShieldCheck, label: 'Admin Panel (Web)', path: '/admin' }] : []),
    ...(isShop && isShopPortalAllowed() ? [{ icon: Store, label: 'Shop Dashboard', path: '/shop-dashboard' }] : []),
    ...(isDelivery && isDeliveryPortalAllowed() ? [{ icon: Truck, label: 'Delivery Partner', path: '/delivery-dashboard' }] : []),
    { icon: ShoppingBag, label: 'Your Orders', path: '/orders' },
    { icon: Bell, label: 'Notifications', path: '/notifications' },
    { icon: Heart, label: 'Favorites', path: '/favorites' },
    { icon: Star, label: 'Reviews', path: '/reviews' },
    { icon: Info, label: 'About Us', path: '/about' },
    { icon: PhoneCall, label: 'Customer Support', path: '/support' },
    { icon: PhoneCall, label: 'Contact Us', path: '/contact' },
    { icon: Instagram, label: 'Follow on Instagram', path: 'https://www.instagram.com/sobaanashraf/' },
    { icon: Truck, label: 'Delivery Policy', path: '/delivery-policy' },
    { icon: Settings, label: 'Settings', path: '/settings' },
    {icon: Smartphone, label: 'Download APK', path: '/download-app'},
    { icon: Code2, label: 'Developer', path: '/developer' },
  ];

  const [showAllRewards, setShowAllRewards] = useState(false);

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300">
      <div className="bg-bg-card px-8 py-12 flex flex-col items-center text-center border-b border-border-subtle shadow-large relative overflow-hidden">
        {/* Background Accent */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary/5 rounded-full -ml-24 -mb-24 blur-3xl transition-colors" />

        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-tr from-primary to-orange-500 rounded-full blur-sm opacity-25 group-hover:opacity-100 transition-opacity" />
          <div className="w-28 h-28 rounded-full bg-bg-elevated flex items-center justify-center p-1.5 shadow-xl relative z-10 overflow-hidden">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile?.name || 'User'}
                className="w-full h-full object-cover rounded-full border-4 border-border-subtle"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full rounded-full border-4 border-border-subtle bg-bg-sub flex items-center justify-center text-text-primary font-black text-3xl">
                {(profile?.name || user?.email || 'Z').charAt(0).toUpperCase()}
              </div>
            )}
            {isUploading && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-full z-20">
                <RefreshCw size={24} className="text-white animate-spin" />
              </div>
            )}
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-1 right-1 p-2 bg-primary text-white rounded-full shadow-lg z-30 active:scale-90 transition-transform"
            >
              <Camera size={14} />
            </button>
          </div>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handlePhotoUpload} 
            accept="image/*" 
            className="hidden" 
          />
        </div>

        <h1 className="text-3xl font-black text-text-primary leading-tight mt-6 tracking-tighter uppercase whitespace-nowrap overflow-hidden text-ellipsis w-full px-4">
          {profile?.name || 'User Profile'}
        </h1>
        
        <div className="flex items-center gap-2 mt-2 bg-bg-sub/50 px-5 py-2 rounded-2xl border border-border-subtle shadow-inner">
          <p className="text-[11px] font-black text-text-muted uppercase tracking-[0.2em]">
            {profile?.phone ? `+91 ${profile.phone}` : (profile?.email || 'No Phone Linked')}
          </p>
          <button 
            onClick={() => isEditingPhone ? handleSavePhone() : setIsEditingPhone(true)}
            className="p-1.5 text-primary hover:bg-primary/5 rounded-lg transition-colors active:scale-90"
          >
            {isEditingPhone ? <Save size={16} /> : <Edit3 size={16} />}
          </button>
        </div>
        
        <AnimatePresence>
          {isEditingPhone && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-5 w-full max-w-[280px] overflow-hidden"
            >
              <div className="relative group">
                <input 
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="w-full bg-bg-sub border-2 border-border-subtle rounded-2xl px-6 py-4 text-sm font-black text-text-primary focus:outline-none focus:border-primary/40 transition-all text-center tracking-[0.2em] shadow-inner"
                  placeholder="10 DIGIT MOBILE"
                  autoFocus
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Zypto Gold Status */}
        {hasGoldSubscription ? (
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mt-8 bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 rounded-[2rem] p-6 text-white shadow-large shadow-amber-500/30 flex items-center justify-between w-full max-w-[340px] relative overflow-hidden group border border-white/20"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-700" />
            <div className="flex items-center gap-4 relative z-10">
              <div className="bg-white/20 p-3 rounded-2xl shadow-inner backdrop-blur-md">
                <Star size={24} className="text-white fill-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
              </div>
              <div className="text-left">
                <h3 className="text-sm font-black italic tracking-tighter uppercase leading-none mb-1.5">
                  Zypto <span className="text-yellow-200">PRO</span>
                </h3>
                <p className="text-[9px] font-black text-white/90 uppercase tracking-[0.2em] leading-none">
                  VALID TILL: {formatDate(profile?.subscription?.expiryDate || '')}
                </p>
              </div>
            </div>
            <div className="bg-white/30 backdrop-blur-md px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border border-white/20 active:scale-95 transition-transform shadow-soft">
              ACTIVE
            </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mt-8 bg-white rounded-[2rem] p-6 text-gray-900 border border-amber-200 shadow-xl w-full max-w-[340px] relative overflow-hidden group"
          >
            <div className="absolute -right-4 -top-4 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-amber-500/10 transition-colors" />
            <div className="flex flex-col gap-4 relative z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-amber-100 p-2.5 rounded-xl text-amber-600">
                    <Zap size={20} className="fill-amber-600" />
                  </div>
                  <h3 className="text-base font-black uppercase tracking-tight">Zypto Pro</h3>
                </div>
                <div className="bg-amber-50 text-amber-600 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">₹40/mo</div>
              </div>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest text-left leading-relaxed">
                Enjoy <span className="text-amber-600">FREE DELIVERY</span> on all orders and get priority support & exclusive deals.
              </p>
              <button 
                onClick={() => buySubscription()}
                className="w-full bg-amber-500 text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
              >
                Get Pro Now
              </button>
            </div>
          </motion.div>
        )}

        <div className="flex gap-4 mt-8 w-full justify-center">
          <div className="flex flex-col items-center bg-bg-sub/30 px-8 py-4 rounded-[1.5rem] border border-border-subtle min-w-[100px] shadow-soft hover:shadow-medium transition-all">
            <span className="text-xl font-black text-text-primary tracking-tighter">{stats.totalOrders}</span>
            <span className="text-[9px] font-black text-text-muted uppercase tracking-[0.25em] mt-1">Orders</span>
          </div>
          <div className="flex flex-col items-center bg-bg-sub/30 px-8 py-4 rounded-[1.5rem] border border-border-subtle min-w-[100px] shadow-soft hover:shadow-medium transition-all">
            <span className="text-xl font-black text-text-primary tracking-tighter">₹{stats.totalSpent.toLocaleString()}</span>
            <span className="text-[9px] font-black text-text-muted uppercase tracking-[0.25em] mt-1">Total Paid</span>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Address Section */}
        {isShop && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-primary rounded-[2.5rem] p-8 shadow-large shadow-primary/30 relative overflow-hidden group cursor-pointer"
            onClick={() => navigate('/shop-dashboard')}
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-24 -mt-24 blur-3xl group-hover:scale-150 transition-transform duration-700" />
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white shadow-inner">
                  <Store size={32} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white uppercase tracking-tight leading-none mb-1">Store Panel</h2>
                  <p className="text-[10px] font-black text-white/80 uppercase tracking-[0.25em]">Manage Your Business</p>
                </div>
              </div>
              <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white group-hover:translate-x-1 transition-transform">
                <ChevronRight size={24} />
              </div>
            </div>
          </motion.div>
        )}

        <div className="bg-bg-card rounded-[2.5rem] p-8 shadow-large border border-border-subtle group">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(255,56,92,0.4)]" />
              <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">My Primary Hub</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLocationPickerOpen(true)}
                className="px-3 py-2.5 rounded-2xl bg-[#FFCE00] text-[#131313] text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <MapPin size={13} /> Map
              </button>
              <button 
                onClick={() => isEditingAddress ? handleSaveAddress() : setIsEditingAddress(true)}
                className={cn(
                  "p-3 rounded-2xl transition-all flex items-center gap-2 shadow-soft active:scale-90",
                  isEditingAddress 
                    ? 'bg-primary text-white px-4 shadow-large shadow-primary/20' 
                    : 'bg-bg-elevated text-primary border border-border-subtle'
                )}
              >
                {isEditingAddress ? (
                  <>
                    <Save size={16} />
                    <span className="text-[10px] font-black uppercase tracking-[0.15em]">Save</span>
                  </>
                ) : (
                  <Edit3 size={16} />
                )}
              </button>
            </div>
          </div>
          
          <AnimatePresence mode="wait">
            {isEditingAddress ? (
              <motion.textarea 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full bg-bg-sub border-2 border-border-subtle rounded-3xl p-6 text-sm font-black text-text-primary focus:outline-none focus:border-primary/40 min-h-[140px] resize-none transition-all placeholder:text-text-muted shadow-inner tracking-tight uppercase"
                placeholder="HOUSE NO, LOCALITY, LANDMARK..."
              />
            ) : (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-start gap-4 p-5 bg-bg-sub/30 rounded-3xl border border-border-subtle shadow-inner"
              >
                <div className="p-3 bg-primary/10 text-primary rounded-xl">
                  <MapPin size={22} className="drop-shadow-sm" />
                </div>
                <p className="text-sm font-black text-text-secondary leading-relaxed uppercase tracking-tight">
                  {profile?.address || 'NO HUB SAVED YET. ADD ONE TO ORDER FASTER!'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Become a Partner Section */}
        {!isDelivery && (
          <div className="bg-bg-card rounded-[2.5rem] p-8 shadow-large border-2 border-primary/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full -mr-24 -mt-24 blur-3xl group-hover:scale-150 transition-transform duration-1000" />
            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center text-white shadow-large shadow-primary/30 group-hover:rotate-12 transition-transform">
                  <Truck size={28} />
                </div>
                <div>
                  <h2 className="text-base font-black text-text-primary uppercase tracking-tight">Earn Extra</h2>
                  <p className="text-[10px] font-black text-primary uppercase tracking-[0.25em] opacity-80">Drive With Us</p>
                </div>
              </div>
              <p className="text-xs font-black text-text-muted mb-8 leading-relaxed uppercase tracking-tight opacity-70">
                Join our elite delivery fleet. Flexible shifts, competitive pay, and instant rewards.
              </p>
              <button 
                onClick={async () => {
                  try {
                    await updateProfile({ deliveryPartnerRequest: 'pending', deliveryPartnerRequestDate: new Date().toISOString() });
                    toast.success('Ambassador request sent!');
                  } catch (error) {
                    toast.error('Mission failed. Try again.');
                  }
                }}
                className="w-full bg-text-primary text-bg-main py-5 rounded-[2rem] font-black text-xs uppercase tracking-[0.25em] shadow-large hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
              >
                Apply Mission <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Rewards Vault Section */}
        <div className="bg-bg-card rounded-[2.5rem] p-8 shadow-large border border-border-subtle">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="bg-primary/10 p-3 rounded-2xl">
                <Gift className="text-primary" size={24} />
              </div>
              <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Rewards Vault</h2>
            </div>
            {profile?.rewards && profile.rewards.length > 2 && (
              <button 
                onClick={() => setShowAllRewards(!showAllRewards)}
                className="text-[10px] font-black text-primary uppercase tracking-[0.2em]"
              >
                {showAllRewards ? 'Show Less' : 'See All'}
              </button>
            )}
          </div>
          
          <div className="space-y-4">
            {(!profile?.rewards || profile.rewards.length === 0) && (
              <div className="flex flex-col items-center py-10 opacity-30">
                <Gift size={40} className="text-text-muted mb-3" />
                <p className="text-[10px] text-text-muted font-black uppercase tracking-[0.25em] text-center">
                  VAULT CURRENTLY EMPTY
                </p>
              </div>
            )}
            
            {(showAllRewards ? profile?.rewards : profile?.rewards?.filter(r => !profile.usedCoupons?.includes(r)).slice(0, 2))?.map((rewardCode) => (
              <div key={rewardCode} className="bg-bg-sub/50 border-2 border-dashed border-primary/30 rounded-3xl p-5 flex items-center justify-between group hover:border-primary/50 transition-colors shadow-inner">
                <div className="flex items-center gap-4">
                  <div className="bg-bg-card p-3 rounded-2xl shadow-soft group-hover:scale-110 transition-transform">
                    <Gift size={20} className="text-primary" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-text-primary uppercase tracking-widest leading-none mb-1.5">{rewardCode}</h4>
                    <p className="text-[10px] text-green-600 font-bold uppercase tracking-widest leading-none">10% FLAT REWARD</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(rewardCode);
                    toast.success('Code Copied');
                  }}
                  className="text-[10px] font-black text-primary uppercase tracking-widest bg-white px-4 py-2 rounded-xl shadow-soft border border-border-subtle active:scale-90 transition-all"
                >
                  COPY
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Orders Overview */}
        {stats.recentOrders.length > 0 && (
          <div className="bg-bg-card rounded-[2.5rem] p-8 shadow-large border border-border-subtle">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Recent Activity</h2>
              <button onClick={() => navigate('/orders')} className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">VIEW ALL</button>
            </div>
            <div className="space-y-6">
              {stats.recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between group cursor-pointer" onClick={() => navigate(`/orders/${order.id}`)}>
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-bg-sub rounded-[1.25rem] flex items-center justify-center text-text-muted border border-border-subtle shadow-inner group-hover:scale-110 transition-transform">
                      <ShoppingBag size={24} className="opacity-40" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-text-primary uppercase tracking-tight truncate max-w-[140px]">
                        {order.items[0]?.name} {order.items.length > 1 ? `+${order.items.length - 1}` : ''}
                      </h4>
                      <p className="text-[10px] font-black text-text-muted uppercase tracking-[0.1em] mt-1 opacity-60">
                        {formatDate(order.createdAt)} • ₹{order.total}
                      </p>
                    </div>
                  </div>
                  <div className="bg-bg-sub p-2.5 rounded-xl text-text-muted border border-border-subtle group-hover:text-primary transition-colors">
                    <ChevronRight size={18} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Install App Prompt */}
        <PWAInstallButton />

        {/* Action Menu */}
        <div className="bg-bg-card rounded-[2.5rem] overflow-hidden shadow-large border border-border-subtle divide-y divide-border-subtle">
          {menuItems.map((item) =>
            item.path.startsWith('http') ? (
              <a
                key={item.label}
                href={item.path}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-8 py-6 active:bg-bg-sub transition-all group"
              >
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 bg-bg-sub/50 text-text-muted rounded-2xl flex items-center justify-center border border-border-subtle shadow-soft group-hover:scale-110 group-hover:text-primary transition-all">
                    <item.icon size={22} />
                  </div>
                  <span className="text-sm font-black text-text-secondary uppercase tracking-tight group-hover:text-text-primary transition-colors">{item.label}</span>
                </div>
                <ChevronRight size={20} className="text-text-muted opacity-20 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </a>
            ) : (
              <button 
                key={item.label}
                onClick={() => navigate(item.path)}
                className="w-full flex items-center justify-between px-8 py-6 active:bg-bg-sub transition-all group"
              >
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 bg-bg-sub/50 text-text-muted rounded-2xl flex items-center justify-center border border-border-subtle shadow-soft group-hover:scale-110 group-hover:text-primary transition-all">
                    <item.icon size={22} />
                  </div>
                  <span className="text-sm font-black text-text-secondary uppercase tracking-tight group-hover:text-text-primary transition-colors">{item.label}</span>
                </div>
                <ChevronRight size={20} className="text-text-muted opacity-20 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
            )
          )}
        </div>

        {/* Global Exit */}
        <button 
          onClick={handleLogout}
          className="w-full bg-bg-card rounded-[2.5rem] p-6 shadow-large border-2 border-red-500/10 flex items-center gap-6 text-red-500 active:bg-red-500/10 transition-all group"
        >
          <div className="w-14 h-14 bg-red-500/10 rounded-[1.25rem] flex items-center justify-center shadow-soft group-hover:scale-110 transition-transform">
            <LogOut size={26} />
          </div>
          <div className="flex flex-col items-start translate-y-0.5">
            <span className="text-sm font-black uppercase tracking-widest">Sign Out</span>
            <span className="text-[10px] font-black uppercase tracking-[0.25em] opacity-60">End Current Session</span>
          </div>
        </button>
      </div>

      <div className="px-6">
        <PageTutorial pageName="profile" />
      </div>

      <div className="text-center text-[10px] text-text-muted mt-12 mb-20 uppercase tracking-[0.4em] font-black opacity-30">
        Zypto SYSTEMS V1.1.2 - SECURED
      </div>

      <LocationPickerModal
        isOpen={isLocationPickerOpen}
        onClose={() => setIsLocationPickerOpen(false)}
        title="Set Delivery Location"
        initialAddress={profile?.address || ''}
        initialCoords={userLocation}
        onConfirm={(newAddress, newCoords) => {
          setAddress(newAddress);
          updateProfile({ address: newAddress });
          updateUserLocation(newCoords);
          toast.success('Delivery hub saved!');
        }}
      />
    </div>
  );
};

export default Profile;
