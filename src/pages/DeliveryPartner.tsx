import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where, updateDoc, doc, setDoc, addDoc, orderBy, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { signInAnonymously } from 'firebase/auth';
import { Order, OrderStatus } from '../types';
import { toast } from 'sonner';
import { Clock, MapPin, Phone, MessageSquare, CheckCircle2, ChevronRight, Navigation, ShieldCheck, Store, Check, Truck, Smartphone, User, Camera, LogOut, ArrowLeft, Send, Zap, BellRing } from 'lucide-react';
import { playSound } from '../lib/audio';
import { motion, AnimatePresence } from 'motion/react';
import axios from 'axios';
import { getApiBaseUrl, getCloudFunctionsUrl } from '../config';
import { useAppContext } from '../context/AppContext';
import { formatTime, formatDate, safeGetDate } from '../lib/dateUtils';
import { sendOrderUpdateEmail } from '../services/emailService';
import { uploadImageToImgbb } from '../services/imgbbService';
import { getCurrentLocation, watchLocation, clearWatch } from '../lib/location';
import { claimOrderForPartner } from '../lib/inventory';

interface Message {
  id: string;
  text: string;
  sender: 'customer' | 'partner';
  timestamp: any;
}

import { Map as GoogleMap, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { GoogleMapsProvider } from '../components/GoogleMapsProvider';
import { GoogleRouteRenderer } from '../components/maps/GoogleRouteRenderer';
import { GMP_ATTRIBUTION_IDS, GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID } from '../lib/mapsConfig';
import { PWAInstallButton } from '../components/PWAInstallButton';

const DeliveryPartner: React.FC = () => {
  const [partner, setPartner] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState({ trips: 0, earnings: 0 });
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showProfile, setShowProfile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user, shopSettings, shops } = useAppContext();
  const routingControlRef = useRef<any>(null);

  const localSessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const savedPartner = localStorage.getItem('delivery_partner');
    if (!savedPartner) {
      navigate('/delivery-login', { replace: true });
      return;
    }
    let parsed: any = null;
    try {
      parsed = JSON.parse(savedPartner);
    } catch {
      localStorage.removeItem('delivery_partner');
      navigate('/delivery-login', { replace: true });
      return;
    }
    if (!parsed?.id) {
      localStorage.removeItem('delivery_partner');
      navigate('/delivery-login', { replace: true });
      return;
    }
    localSessionIdRef.current = parsed.sessionId || null;
    setPartner(parsed);

    if (!auth.currentUser) {
      signInAnonymously(auth).catch(() => {});
    }

    const unsub = onSnapshot(
      doc(db, 'deliveryPartners', parsed.id),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.sessionId && localSessionIdRef.current && data.sessionId !== localSessionIdRef.current) {
            toast.info('You have been logged in on another device.');
            localStorage.removeItem('delivery_partner');
            navigate('/delivery-login', { replace: true });
            return;
          }
          setPartner((prev: any) => ({ ...prev, ...data }));
        }
      },
      (err) => console.warn('Partner sync warning:', err)
    );
    setLoading(false);
    return () => unsub();
  }, [navigate]);

  useEffect(() => {
    if (!activeChat) return;

    const q = query(
      collection(db, 'orders', activeChat, 'chat'),
      orderBy('timestamp', 'asc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Message));
      setChatMessages(msgs);
    });

    return () => unsub();
  }, [activeChat]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat) return;

    try {
      const text = newMessage;
      setNewMessage('');
      await addDoc(collection(db, 'orders', activeChat, 'chat'), {
        text,
        sender: 'partner',
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `orders/${activeChat}/chat`);
      toast.error('Failed to send message');
    }
  };

  const isOnline = partner?.active ?? false;
  const isAvailable = partner?.isAvailable ?? false;

  useEffect(() => {
    if (!partner?.id) return;

    // Fetch all orders for this partner to calculate stats
    const statsQuery = query(
      collection(db, 'orders'),
      where('deliveryPartnerId', '==', partner.id)
    );
    const unsubStats = onSnapshot(statsQuery, (snapshot) => {
      const deliveredOrders = snapshot.docs
        .map(doc => doc.data() as Order)
        .filter(o => o.status === 'delivered');
      
      setStats({
        trips: deliveredOrders.length,
        earnings: deliveredOrders.length * 40 // Assuming 40 per delivery
      });
    }, (error) => {
      console.error("Stats query error:", error);
    });

    // Show orders that are 'packed', 'at-store', 'preparing' or 'accepted' (available to pick up) or assigned to this partner
    const q = query(
      collection(db, 'orders'), 
      where('status', 'in', ['accepted', 'preparing', 'at-store', 'packed', 'out-for-delivery'])
    );
    let previousCount = 0;
    const unsub = onSnapshot(q, (snapshot) => {
      const allOrders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      // Filter orders: either assigned to me, or unassigned and in a pickup-ready state
      const myOrders = allOrders.filter(o => 
        o.deliveryPartnerId === partner.id || 
        (!o.deliveryPartnerId && ['packed', 'preparing', 'accepted', 'at-store'].includes(o.status) && isAvailable && isOnline)
      );
      
      if (myOrders.length > previousCount && previousCount > 0) {
        playSound('notification');
        toast.info('New Order Available!', { icon: <BellRing className="text-primary" /> });
      }
      previousCount = myOrders.length;
      
      setOrders(myOrders);
    }, (error) => {
      console.error("Firestore onSnapshot error:", error);
      toast.error("Failed to fetch orders. Please check permissions.");
    });
    return () => {
      unsubStats();
      unsub();
    };
  }, [partner?.id, isOnline, isAvailable]);

  const ordersRef = useRef<Order[]>([]);
  const lastLocationWriteRef = useRef<number>(0);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    let watchId: string | undefined;
    let cancelled = false;

    const pushCoords = (coords: { lat: number; lng: number }, force = false) => {
      if (cancelled || !partner?.id) return;
      const now = Date.now();
      // Immediate first push; throttle subsequent writes to 15s to protect free-tier Firestore write quota
      if (!force && lastLocationWriteRef.current > 0 && now - lastLocationWriteRef.current < 15000) return;
      lastLocationWriteRef.current = now;

      const { lat, lng } = coords;
      const isoNow = new Date().toISOString();

      setPartner((prev: any) => (prev ? { ...prev, currentLocation: { lat, lng } } : prev));

      updateDoc(doc(db, 'deliveryPartners', partner.id), {
        currentLocation: { lat, lng },
        lastLocationUpdate: isoNow,
      }).catch(() => {});

      const activeDeliveries = ordersRef.current.filter(
        (o) => o.status === 'out-for-delivery' && o.deliveryPartnerId === partner.id
      );
      for (const order of activeDeliveries) {
        updateDoc(doc(db, 'orders', order.id), {
          driverLocation: { lat, lng },
        }).catch(() => {});

        setDoc(
          doc(db, 'deliveryTracking', order.id),
          {
            orderId: order.id,
            lat,
            lng,
            updatedAt: isoNow,
          },
          { merge: true }
        ).catch(() => {});
      }
    };

    const setupWatch = async () => {
      if (isOnline && partner?.id) {
        const initial = await getCurrentLocation({ silent: true });
        if (initial && !cancelled) {
          pushCoords(initial, true);
        }
        watchId = await watchLocation(async (coords) => {
          pushCoords(coords, false);
        });
      }
    };

    setupWatch();

    return () => {
      cancelled = true;
      if (watchId) clearWatch(watchId);
    };
  }, [isOnline, partner?.id]);

  const toggleOnline = async () => {
    if (!partner?.id) return;
    const newStatus = !isOnline;
    await updateDoc(doc(db, 'deliveryPartners', partner.id), { active: newStatus });
  };

  const toggleAvailability = async () => {
    if (!partner?.id) return;
    const newAvail = !isAvailable;
    await updateDoc(doc(db, 'deliveryPartners', partner.id), { isAvailable: newAvail });
  };

  const handleAcceptOrder = async (order: Order) => {
    if (!partner?.id) return;
    try {
      await claimOrderForPartner(order.id, {
        deliveryPartnerId: partner.id,
        deliveryPartnerAuthUid: partner.authUid || user?.uid || auth.currentUser?.uid || '',
        deliveryPartnerName: partner.name,
        deliveryPartnerPhone: partner.phone,
        deliveryPartnerVehicleName: partner.vehicleName || '',
        deliveryPartnerVehicleNumber: partner.vehicleNumber || '',
      });
      toast.success('Order accepted! Head to the store.');
    } catch (error: any) {
      toast.error(error?.message || 'Failed to accept order');
    }
  };

  const handleArriveAtStore = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { 
        status: 'at-store', 
        updatedAt: new Date().toISOString() 
      });
      toast.success('Arrived at store! Wait for pickup.');
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handlePickupOrder = async (order: Order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), { 
        status: 'out-for-delivery',
        pickedUpAt: new Date().toISOString(),
        updatedAt: new Date().toISOString() 
      });
      
      // Send SMS update to customer
      if (order.userPhone) {
        const smsMessage = `Your Zypto order is out for delivery and will arrive soon!`;
        axios.post(`${getCloudFunctionsUrl()}/sendSms`, {
          phone: order.userPhone,
          message: smsMessage
        }).catch(err => console.error('Delivery update SMS failed:', err));
      }

      toast.success('Items picked up! Start delivery.');
    } catch (error) {
      toast.error('Failed to start delivery');
    }
  };

  const handleStatusUpdate = async (orderId: string, status: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { status, updatedAt: new Date().toISOString() });
      
      // Email notification for status update
      const order = orders.find(o => o.id === orderId);
      if (order && order.userEmail && shopSettings?.emailNotificationsEnabled) {
        sendOrderUpdateEmail(
          order.userEmail, 
          order, 
          status, 
          shopSettings.shopName || 'Zypto',
          shopSettings.logoImage
        ).catch(err => {
          console.error('Failed to send status update email:', err);
        });
      }

      toast.success(`Order status updated to ${status}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleCompleteOrder = async (order: Order) => {
    const inputOtp = otpInputs[order.id] || '';
    const expectedOtp = order.otp || order.id.replace(/\D/g, '').slice(-4) || '1234';
    if (inputOtp === expectedOtp) {
      try {
        await updateDoc(doc(db, 'orders', order.id), { status: 'delivered', updatedAt: new Date().toISOString() });

        // Email notification for status update
        if (order.userEmail && shopSettings?.emailNotificationsEnabled) {
          sendOrderUpdateEmail(
            order.userEmail, 
            order, 
            'delivered', 
            shopSettings.shopName || 'Zypto',
            shopSettings.logoImage
          ).catch(err => {
            console.error('Failed to send status update email:', err);
          });
        }

        toast.success('Order delivered successfully!');
        setOtpInputs(prev => {
          const next = { ...prev };
          delete next[order.id];
          return next;
        });
      } catch (error) {
        toast.error('Failed to complete order');
      }
    } else {
      toast.error('Invalid OTP. Please check with customer.');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !partner?.id) return;

    try {
      setUploading(true);
      const downloadURL = await uploadImageToImgbb(file);

      await updateDoc(doc(db, 'deliveryPartners', partner.id), {
        photoURL: downloadURL
      });

      const updatedPartner = { ...partner, photoURL: downloadURL };
      setPartner(updatedPartner);
      localStorage.setItem('delivery_partner', JSON.stringify(updatedPartner));
      toast.success('Profile picture updated!');
    } catch (error) {
      console.error('Error uploading photo:', error);
      toast.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  if (loading || !partner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <AnimatePresence>
        {showProfile && (
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed inset-0 z-[100] bg-white overflow-y-auto"
          >
            <div className="max-w-md mx-auto px-6 py-8">
              <div className="flex items-center gap-4 mb-12">
                <button 
                  onClick={() => setShowProfile(false)}
                  className="p-3 bg-gray-50 rounded-2xl"
                >
                  <ArrowLeft size={20} />
                </button>
                <h2 className="text-xl font-black text-gray-900 uppercase italic tracking-widest">My Profile</h2>
              </div>

              <div className="flex flex-col items-center mb-12">
                <div className="relative group mb-6">
                  <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden bg-gray-100 border-4 border-white shadow-2xl">
                    {partner.photoURL ? (
                      <img src={partner.photoURL} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <User size={48} />
                      </div>
                    )}
                    {uploading && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 w-12 h-12 bg-primary text-white rounded-2xl flex items-center justify-center shadow-xl active:scale-90 transition-all border-4 border-white"
                  >
                    <Camera size={20} />
                  </button>
                  <input 
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                  />
                </div>
                <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">{partner.name}</h3>
                <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mt-1">Certified Partner</span>
              </div>

              <div className="space-y-4">
                <div className="bg-gray-50 p-6 rounded-[2rem] border border-gray-100">
                  <div className="space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <Smartphone size={18} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Phone Number</p>
                        <p className="text-sm font-black text-gray-700 mt-0.5">{partner.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <Truck size={18} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Vehicle Details</p>
                        <p className="text-sm font-black text-gray-700 mt-0.5">{partner.vehicleName || 'NO VEHICLE'} • {partner.vehicleNumber || 'NO NUMBER'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => {
                    localStorage.removeItem('delivery_partner');
                    navigate('/delivery-login');
                  }}
                  className="w-full bg-red-50 text-red-500 py-5 rounded-[2rem] font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 active:scale-[0.98] transition-all mt-8"
                >
                  <LogOut size={18} /> Logout Session
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-50"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-md mx-auto px-5 py-3.5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setShowProfile(true)}
                className="relative group"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gray-100 border-2 border-primary/20">
                  {partner.photoURL ? (
                    <img src={partner.photoURL} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300">
                      <User size={20} />
                    </div>
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-primary text-white rounded-lg flex items-center justify-center border-2 border-white">
                  <User size={10} />
                </div>
              </button>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <img src="/zypto-logo.png" alt="Zypto" className="w-6 h-6 rounded-lg object-cover shrink-0" />
                  <h1 className="text-lg font-black text-gray-900 leading-tight uppercase italic tracking-tighter">Zypto Rider</h1>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{partner?.vehicleName || 'No Vehicle'} • {partner?.vehicleNumber || 'No Number'}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={toggleOnline}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${
                  isOnline 
                    ? 'bg-green-500 text-white shadow-lg shadow-green-500/20' 
                    : 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                }`}
              >
                {isOnline ? 'Go Offline' : 'Go Online'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {isOnline && (
              <button 
                onClick={toggleAvailability}
                className={`w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2 ${
                  isAvailable 
                    ? 'bg-primary text-gray-900 shadow-lg shadow-primary/20' 
                    : 'bg-gray-100 text-gray-600 border border-gray-200'
                }`}
              >
                {isAvailable ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                {isAvailable ? 'Ready for Orders' : 'Tap to Receive Orders'}
              </button>
            )}
            <PWAInstallButton />
          </div>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4 px-6 mt-4">
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-all">
              <Truck size={48} className="text-primary" />
            </div>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-2">Shift Earnings</span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black text-primary italic tracking-tight">₹</span>
              <span className="text-3xl font-black text-gray-900 tracking-tighter">{stats.earnings}</span>
            </div>
          </div>
          <div className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-all">
              <CheckCircle2 size={48} className="text-green-500" />
            </div>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-2">Total Trips</span>
            <span className="text-3xl font-black text-gray-900 tracking-tighter">{stats.trips}</span>
          </div>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em]">Live Feed / Active Work</h2>
          <div className="h-1 flex-1 mx-4 bg-gray-100 rounded-full overflow-hidden">
            <motion.div 
              animate={{ x: ['-100%', '100%'] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              className="w-1/3 h-full bg-primary/20 transition-all"
            />
          </div>
        </div>
        <div className="space-y-6">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">#{order.id.slice(-6).toUpperCase()}</span>
                  <span className="text-sm font-black text-gray-900">₹{order.total} • {order.items?.length || 0} Items • {formatTime(order.createdAt)}</span>
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                  order.status === 'out-for-delivery' ? 'bg-orange-100 text-orange-600' : 
                  order.status === 'delivered' ? 'bg-green-100 text-green-600' :
                  'bg-blue-100 text-blue-600'
                }`}>
                  {order.status}
                </div>
              </div>

              <div className="space-y-4 mb-6 mt-2">
                {order.status === 'out-for-delivery' && (() => {
                  const originCoords = partner?.currentLocation || order.shopLocation || null;
                  const customerDestUrl = order.userLocation?.lat && order.userLocation?.lng
                    ? `https://www.google.com/maps/dir/?api=1&destination=${order.userLocation.lat},${order.userLocation.lng}`
                    : order.address
                    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.address)}`
                    : null;

                  if (originCoords && GOOGLE_MAPS_API_KEY) {
                    return (
                      <div className="h-64 w-full rounded-2xl overflow-hidden border border-gray-100 shadow-inner z-0 relative">
                        <GoogleMapsProvider>
                          <GoogleMap
                            mapId={GOOGLE_MAPS_MAP_ID}
                            defaultCenter={{ lat: originCoords.lat, lng: originCoords.lng }}
                            defaultZoom={14}
                            gestureHandling="greedy"
                            disableDefaultUI={true}
                            zoomControl={true}
                            internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
                            style={{ height: '100%', width: '100%' }}
                          >
                            {partner?.currentLocation && (
                              <AdvancedMarker
                                position={{
                                  lat: partner.currentLocation.lat,
                                  lng: partner.currentLocation.lng,
                                }}
                                title="Your Location"
                              >
                                <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                              </AdvancedMarker>
                            )}

                            {order.shopLocation && (
                              <AdvancedMarker
                                position={{ lat: order.shopLocation.lat, lng: order.shopLocation.lng }}
                                title={`Shop: ${order.shopName || 'Store'}`}
                              >
                                <div className="bg-primary p-1.5 rounded-full border-2 border-white shadow-lg">
                                  <Store size={14} className="text-white" />
                                </div>
                              </AdvancedMarker>
                            )}

                            {order.userLocation && (
                              <AdvancedMarker
                                position={{ lat: order.userLocation.lat, lng: order.userLocation.lng }}
                                title={`Customer: ${order.userName}`}
                              >
                                <div className="bg-blue-600 p-1.5 rounded-full border-2 border-white shadow-lg">
                                  <MapPin size={14} className="text-white" />
                                </div>
                              </AdvancedMarker>
                            )}

                            {order.userLocation && (
                              <GoogleRouteRenderer
                                origin={{ lat: originCoords.lat, lng: originCoords.lng }}
                                destination={{
                                  lat: order.userLocation.lat,
                                  lng: order.userLocation.lng,
                                }}
                                travelMode="DRIVING"
                                strokeColor="#E23744"
                                strokeWeight={5}
                              />
                            )}
                          </GoogleMap>
                        </GoogleMapsProvider>
                        {customerDestUrl && (
                          <a
                            href={customerDestUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute bottom-3 left-3 bg-white text-gray-900 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl border border-gray-100 flex items-center gap-1.5"
                          >
                            <Navigation size={12} className="text-primary" /> Open Directions
                          </a>
                        )}
                      </div>
                    );
                  }

                  return customerDestUrl ? (
                    <a
                      href={customerDestUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full bg-[#131313] text-[#FFCE00] py-3.5 px-4 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
                    >
                      <Navigation size={16} /> Open Route in Google Maps
                    </a>
                  ) : null;
                })()}

                <div className="relative h-20 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                  <div className="absolute top-1/2 left-8 right-8 h-0.5 bg-gray-100 -translate-y-1/2" />
                  <div className="absolute top-1/2 left-8 right-8 h-0.5 bg-gradient-to-r from-primary/30 to-accent/30 -translate-y-1/2 overflow-hidden">
                    <motion.div 
                      initial={{ x: '-100%' }}
                      animate={{ x: '100%' }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                      className="w-1/2 h-full bg-primary"
                    />
                  </div>
                  
                  <div className="absolute inset-0 flex justify-between items-center px-4">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
                        <Store size={18} className="text-primary" />
                      </div>
                      <span className="text-[8px] font-black text-gray-400 uppercase">Pickup</span>
                    </div>
                    
                    <motion.div 
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="flex flex-col items-center gap-2 z-10"
                    >
                      <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center text-white shadow-lg shadow-primary/20">
                        <Truck size={22} />
                      </div>
                      <span className="text-[8px] font-black text-primary uppercase">You</span>
                    </motion.div>

                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
                        <MapPin size={18} className="text-accent" />
                      </div>
                      <span className="text-[8px] font-black text-gray-400 uppercase">Drop</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const pickupShop = (shops || []).find((s: any) => s.id === order.shopId);
                  const shopMapsUrl = order.shopLocation?.lat
                    ? `https://www.google.com/maps/dir/?api=1&destination=${order.shopLocation.lat},${order.shopLocation.lng}`
                    : pickupShop?.address
                    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(pickupShop.address)}`
                    : null;
                  return (
                    <div className="space-y-3 mb-4">
                      <div className="bg-amber-50/70 rounded-2xl p-3.5 border border-amber-200 space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <Store size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider">
                              1. Pick Up From Shop
                            </span>
                            <h4 className="text-sm font-black text-gray-900 truncate">
                              {order.shopName || pickupShop?.name || 'Connected Local Shop'}
                            </h4>
                            {pickupShop?.address && (
                              <p className="text-xs text-gray-600 mt-0.5 leading-snug">{pickupShop.address}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {pickupShop?.phone && (
                            <a
                              href={`tel:${pickupShop.phone}`}
                              className="flex-1 bg-white border border-amber-300 text-amber-900 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                            >
                              <Phone size={14} /> Call Shop
                            </a>
                          )}
                          {shopMapsUrl && (
                            <a
                              href={shopMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 bg-amber-500 text-white py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                            >
                              <Navigation size={14} /> Shop Map
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="bg-emerald-50/70 rounded-2xl p-3.5 border border-emerald-200 space-y-2">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
                            <MapPin size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider">
                              2. Deliver to Customer (Collect ₹{order.total} Cash)
                            </span>
                            <h4 className="text-sm font-black text-gray-900">{order.userName || 'Customer'}</h4>
                            <p className="text-xs text-gray-700 mt-0.5 leading-snug">{order.address}</p>
                            {order.userPhone && (
                              <p className="text-xs font-black text-accent mt-1">{order.userPhone}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {order.status === 'at-store' && (
                  <div className="text-center py-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 flex items-center justify-center gap-2 mb-4">
                    <Clock size={16} className="animate-spin text-blue-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Waiting for Shop to finish</span>
                  </div>
                )}

                {(order.status === 'packed' || order.status === 'at-store' || order.status === 'preparing' || order.status === 'accepted') && !order.deliveryPartnerId && (
                  <button 
                    onClick={() => handleAcceptOrder(order)}
                    className="w-full bg-primary text-white py-4 rounded-2xl text-sm font-black flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg shadow-primary/20 uppercase tracking-widest"
                  >
                    <Truck size={20} /> Accept & Start
                  </button>
                )}

                {order.status === 'accepted' && order.deliveryPartnerId === partner?.id && (
                  <button 
                    onClick={() => handleArriveAtStore(order.id)}
                    className="w-full bg-accent text-white py-4 rounded-2xl text-sm font-black flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg shadow-accent/20 uppercase tracking-widest"
                  >
                    <MapPin size={20} /> Arrived at Shop
                  </button>
                )}

                {(order.status === 'packed' || order.status === 'at-store') && order.deliveryPartnerId === partner?.id && (
                  <button 
                    onClick={() => handlePickupOrder(order)}
                    className="w-full bg-blue-600 text-white py-4 rounded-2xl text-sm font-black flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg shadow-blue-600/20 uppercase tracking-widest"
                  >
                    <Check size={20} /> Items Picked Up
                  </button>
                )}

                {order.status === 'out-for-delivery' && order.deliveryPartnerId === partner?.id && (
                  <div className="space-y-4">
                    <div className="flex gap-2 mb-4">
                      {order.userPhone ? (
                        <a 
                          href={`tel:${order.userPhone}`}
                          className="flex-1 bg-white border border-gray-200 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 active:scale-95 transition-all uppercase tracking-widest"
                        >
                          <Phone size={14} /> Call
                        </a>
                      ) : null}
                      <a 
                        href={
                          order.userLocation?.lat && order.userLocation?.lng
                            ? `https://www.google.com/maps/dir/?api=1&destination=${order.userLocation.lat},${order.userLocation.lng}`
                            : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.address || '')}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 bg-white border border-gray-200 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 active:scale-95 transition-all uppercase tracking-widest"
                      >
                        <Navigation size={14} /> Navigate
                      </a>
                    </div>
                    
                    <button 
                      onClick={() => setActiveChat(order.id)}
                      className="w-full bg-blue-50 text-blue-600 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-3 active:scale-95 transition-all border border-blue-100 mb-4"
                    >
                      <MessageSquare size={16} /> Open Chat with Customer
                    </button>

                    <div className="space-y-4 pt-4 border-t border-gray-100">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck size={16} className="text-primary" />
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Verify Customer OTP</span>
                      </div>
                      <div className="flex items-center gap-3 bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-5 focus-within:border-primary transition-all shadow-inner group">
                        <Smartphone size={24} className="text-primary group-focus-within:animate-bounce" />
                        <input 
                          type="tel" 
                          placeholder="ENTER 4-DIGIT CODE" 
                          value={otpInputs[order.id] || ''}
                          onChange={(e) => {
                            setOtpInputs({ ...otpInputs, [order.id]: e.target.value.replace(/\D/g, '').slice(0, 4) });
                          }}
                          className="bg-transparent flex-1 text-xl font-black outline-none tracking-[0.5em] text-gray-900 placeholder:text-gray-300 placeholder:tracking-normal placeholder:text-[10px]"
                        />
                      </div>
                      <button 
                        onClick={() => handleCompleteOrder(order)}
                        disabled={(otpInputs[order.id] || '').length < 4}
                        className="w-full bg-green-600 hover:bg-green-700 text-white py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-green-600/20 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-3"
                      >
                        <CheckCircle2 size={20} /> Complete Delivery
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {orders.length === 0 && (
            <div className="h-[40vh] flex flex-col items-center justify-center text-center p-8">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <Truck size={48} className="text-gray-200" />
              </div>
              <h3 className="text-lg font-black text-gray-800">No active orders</h3>
              <p className="text-xs text-gray-500 mt-2">Wait for new orders to arrive. Stay online!</p>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {activeChat && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            className="fixed inset-0 z-[2000] bg-white flex flex-col"
          >
            <div className="px-6 py-6 border-b border-gray-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setActiveChat(null)}
                  className="p-3 bg-gray-50 rounded-2xl"
                >
                  <ArrowLeft size={20} className="text-gray-600" />
                </button>
                <div>
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">
                    Chat with {orders.find(o => o.id === activeChat)?.userName || 'Customer'}
                  </h3>
                  <p className="text-[10px] font-black text-green-500 uppercase tracking-widest mt-0.5">Online Status Active</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 hide-scrollbar">
              {chatMessages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
                  <MessageSquare size={40} className="text-gray-300 mb-4" />
                  <p className="text-xs font-black uppercase tracking-widest">No messages yet</p>
                </div>
              )}
              {chatMessages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex flex-col ${msg.sender === 'partner' ? 'items-end' : 'items-start'}`}
                >
                  <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm font-bold ${
                    msg.sender === 'partner' 
                      ? 'bg-primary text-white rounded-tr-none' 
                      : 'bg-gray-100 text-gray-800 rounded-tl-none'
                  }`}>
                    {msg.text}
                  </div>
                  <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest mt-1">
                    {msg.timestamp ? new Date(msg.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sending...'}
                  </span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <div className="p-6 border-t border-gray-100 bg-white pb-10">
              <form onSubmit={handleSendMessage} className="flex gap-3">
                <input 
                  type="text" 
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Tell customer your ETA..."
                  className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:border-primary transition-all text-neutral-900"
                />
                <button 
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="bg-primary text-white p-4 rounded-2xl shadow-lg active:scale-95 transition-all"
                >
                  <Send size={24} />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DeliveryPartner;
