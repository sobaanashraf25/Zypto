import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Map as GoogleMap, AdvancedMarker, InfoWindow, useMap, useAdvancedMarkerRef } from '@vis.gl/react-google-maps';
import { ArrowLeft, Phone, MessageSquare, CheckCircle2, Clock, MapPin, ShieldCheck, Bike, Zap, FileText, Box, Crosshair, Store, Navigation } from 'lucide-react';
import { db } from '../firebase';
import { doc, onSnapshot, collection, addDoc, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { Order, OrderStatus } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { ZYPTO_STORE_COORDS, calculateDistance } from '../lib/distance';
import Invoice from '../components/Invoice';
import PageTutorial from '../components/PageTutorial';
import { GoogleMapsProvider } from '../components/GoogleMapsProvider';
import { GoogleRouteRenderer, RouteComputedResult } from '../components/maps/GoogleRouteRenderer';
import { GMP_ATTRIBUTION_IDS, GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID } from '../lib/mapsConfig';
import { toast } from 'sonner';

// --- Types & Constants ---
interface Message {
  id: string;
  text: string;
  sender: 'customer' | 'partner';
  timestamp: any;
}

const DEFAULT_ZOOM = 15;
const ROTATION_THRESHOLD = 0.00005;

// --- Helper Functions ---
const getBearing = (start: [number, number], end: [number, number]) => {
  const startLat = (start[0] * Math.PI) / 180;
  const startLng = (start[1] * Math.PI) / 180;
  const endLat = (end[0] * Math.PI) / 180;
  const endLng = (end[1] * Math.PI) / 180;

  const y = Math.sin(endLng - startLng) * Math.cos(endLat);
  const x = Math.cos(startLat) * Math.sin(endLat) - Math.sin(startLat) * Math.cos(endLat) * Math.cos(endLng - startLng);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
};

interface GoogleMapControllerProps {
  center: google.maps.LatLngLiteral;
  autoFollow: boolean;
  recenterSignal: number;
  onUserInteraction: () => void;
}

const GoogleMapController: React.FC<GoogleMapControllerProps> = ({
  center,
  autoFollow,
  recenterSignal,
  onUserInteraction,
}) => {
  const map = useMap();
  const lastPanRef = useRef<number>(0);
  const lat = center.lat;
  const lng = center.lng;

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('dragstart', onUserInteraction);
    return () => {
      listener.remove();
    };
  }, [map, onUserInteraction]);

  useEffect(() => {
    if (!map || !autoFollow) return;
    const now = Date.now();
    if (now - lastPanRef.current > 1200) {
      map.panTo({ lat, lng });
      lastPanRef.current = now;
    }
  }, [map, lat, lng, autoFollow, recenterSignal]);

  return null;
};

const ShopMarkerWithInfo: React.FC<{ position: google.maps.LatLngLiteral; name: string }> = ({ position, name }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setOpen((o) => !o)}
        title={name}
      >
        <div className="bg-primary p-2.5 rounded-full border-2 border-white shadow-xl flex items-center justify-center">
          <Store size={16} className="text-white" />
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="text-xs font-black text-gray-900">{name}</div>
          <div className="text-[10px] font-bold text-gray-500">Pickup Store</div>
        </InfoWindow>
      )}
    </>
  );
};

const CustomerMarkerWithInfo: React.FC<{ position: google.maps.LatLngLiteral; address: string }> = ({ position, address }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setOpen((o) => !o)}
        title="Delivery Location"
        zIndex={100}
      >
        <div className="bg-indigo-600 p-2.5 rounded-full border-2 border-white shadow-xl flex items-center justify-center">
          <MapPin size={16} className="text-white" />
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="text-xs font-black text-gray-900">Your Delivery Pin</div>
          <div className="text-[10px] font-medium text-gray-600 max-w-[180px]">{address}</div>
        </InfoWindow>
      )}
    </>
  );
};

// --- Main Component ---

const OrderTracking: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { userLocation, shopSettings } = useAppContext();

  const [order, setOrder] = useState<Order | null>(null);
  const [deliveryPos, setDeliveryPos] = useState<[number, number]>([ZYPTO_STORE_COORDS.lat, ZYPTO_STORE_COORDS.lng]);
  const [riderHeading, setRiderHeading] = useState(0);
  const [autoFollow, setAutoFollow] = useState(true);
  const [routePoints, setRoutePoints] = useState<[number, number][]>([]);
  const [showMap, setShowMap] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isOtpRevealed, setIsOtpRevealed] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [routeMeta, setRouteMeta] = useState<{ distanceKm?: number; durationMins?: number }>({});
  const [deliveryPartner, setDeliveryPartner] = useState<any>(null);

  const prevPosRef = useRef<[number, number] | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const simulationRef = useRef<number>(0);

  // --- Memos & Derived State ---
  const storePos = useMemo<[number, number]>(() => {
    if (order?.shopLocation) return [order.shopLocation.lat, order.shopLocation.lng];
    return [ZYPTO_STORE_COORDS.lat, ZYPTO_STORE_COORDS.lng];
  }, [order?.shopLocation?.lat, order?.shopLocation?.lng]);

  const customerPos = useMemo<[number, number]>(() => {
    if (order?.userLocation) return [order.userLocation.lat, order.userLocation.lng];
    if (userLocation) return [userLocation.lat, userLocation.lng];
    return [24.5850, 84.7950];
  }, [order?.userLocation?.lat, order?.userLocation?.lng, userLocation?.lat, userLocation?.lng]);

  const storeLatLng = useMemo<google.maps.LatLngLiteral>(
    () => ({ lat: storePos[0], lng: storePos[1] }),
    [storePos[0], storePos[1]]
  );
  const customerLatLng = useMemo<google.maps.LatLngLiteral>(
    () => ({ lat: customerPos[0], lng: customerPos[1] }),
    [customerPos[0], customerPos[1]]
  );
  const deliveryLatLng = useMemo<google.maps.LatLngLiteral>(
    () => ({ lat: deliveryPos[0], lng: deliveryPos[1] }),
    [deliveryPos[0], deliveryPos[1]]
  );

  const etaText = useMemo(() => {
    if (!order) return 'Locating...';
    if (order.status === 'delivered') return 'Delivered!';
    if (order.status === 'out-for-delivery') {
      const dist = calculateDistance(deliveryPos[0], deliveryPos[1], customerPos[0], customerPos[1]);
      if (dist < 0.05) return 'Rider is at your location';
      if (routeMeta.durationMins && dist > 0.2) {
        return `Arriving in ${routeMeta.durationMins} min${routeMeta.durationMins > 1 ? 's' : ''} (${routeMeta.distanceKm?.toFixed(1)} km)`;
      }
      const mins = Math.max(1, Math.round(dist * 3 + 2));
      return `Arriving in ${mins} min${mins > 1 ? 's' : ''}`;
    }
    if (order.status === 'preparing') return 'Shop is preparing your order';
    if (order.status === 'pending') return 'Order received';
    return 'Processing...';
  }, [order?.status, deliveryPos, customerPos, routeMeta.durationMins, routeMeta.distanceKm]);

  // --- Handlers ---
  const handleUserInteraction = useCallback(() => {
    setAutoFollow(false);
  }, []);

  const handleRecenter = () => {
    setAutoFollow(true);
    setRecenterSignal((s) => s + 1);
  };

  const handleRouteComputed = useCallback((result: RouteComputedResult) => {
    if (result.path.length > 0) {
      const pts: [number, number][] = result.path.map((p) => [p.lat, p.lng]);
      setRoutePoints(pts);
      if (!prevPosRef.current) {
        setDeliveryPos(pts[0]);
        prevPosRef.current = pts[0];
      }
    }
    setRouteMeta({
      distanceKm: result.distanceMeters ? result.distanceMeters / 1000 : undefined,
      durationMins: result.durationMillis ? Math.max(1, Math.round(result.durationMillis / 60000)) : undefined,
    });
  }, []);

  // --- Effects ---

  // Initial load delay for map stability
  useEffect(() => {
    const timer = setTimeout(() => setShowMap(true), 500);
    return () => clearTimeout(timer);
  }, []);

  // Order sync
  useEffect(() => {
    if (!orderId) return;
    return onSnapshot(doc(db, 'orders', orderId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as Order;
        setOrder({ id: docSnap.id, ...data });
        // Set initial delivery pos if not out-for-delivery
        if (data.status !== 'out-for-delivery' && data.shopLocation) {
          setDeliveryPos([data.shopLocation.lat, data.shopLocation.lng]);
        }
      }
    });
  }, [orderId]);

  // Tracking logic (Real + Simulation)
  useEffect(() => {
    if (!orderId || order?.status !== 'out-for-delivery') return;

    let simulationInterval: NodeJS.Timeout;

    const unsubRealTracking = onSnapshot(doc(db, 'deliveryTracking', orderId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.lat && data.lng) {
          const newPos: [number, number] = [data.lat, data.lng];
          
          // Smooth rotation
          if (prevPosRef.current) {
            const dist = Math.sqrt(Math.pow(newPos[0] - prevPosRef.current[0], 2) + Math.pow(newPos[1] - prevPosRef.current[1], 2));
            if (dist > ROTATION_THRESHOLD) {
              setRiderHeading(getBearing(prevPosRef.current, newPos));
            }
          }
          
          setDeliveryPos(newPos);
          prevPosRef.current = newPos;
          return;
        }
      }

      // If no real data, start simulator
      if (!routePoints.length) return;

      if (!simulationInterval) {
        simulationInterval = setInterval(() => {
          simulationRef.current += 0.0006; // Smooth progression
          if (simulationRef.current >= 1) {
            simulationRef.current = 1;
            clearInterval(simulationInterval);
          }

          const targetIndex = Math.floor(simulationRef.current * (routePoints.length - 1));
          const nextPos = routePoints[targetIndex];
          
          if (nextPos && prevPosRef.current) {
             const dist = Math.sqrt(Math.pow(nextPos[0] - prevPosRef.current[0], 2) + Math.pow(nextPos[1] - prevPosRef.current[1], 2));
             if (dist > ROTATION_THRESHOLD) {
               setRiderHeading(getBearing(prevPosRef.current, nextPos));
             }
             setDeliveryPos(nextPos);
             prevPosRef.current = nextPos;
          } else if (nextPos) {
             setDeliveryPos(nextPos);
             prevPosRef.current = nextPos;
          }
        }, 30); // 30fps for smooth visual
      }
    });

    return () => {
      unsubRealTracking();
      if (simulationInterval) clearInterval(simulationInterval);
    };
  }, [orderId, order?.status, routePoints]);

  // Chat sync
  useEffect(() => {
    if (!orderId || !showChat) return;
    const q = query(collection(db, 'orders', orderId, 'chat'), orderBy('timestamp', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    });
  }, [orderId, showChat]);

  // Scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!order?.deliveryPartnerId) return;
    const unsub = onSnapshot(doc(db, 'deliveryPartners', order.deliveryPartnerId), (docSnap) => {
      if (docSnap.exists()) {
        setDeliveryPartner(docSnap.data());
      }
    });
    return () => unsub();
  }, [order?.deliveryPartnerId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !orderId) return;
    const text = newMessage;
    setNewMessage('');
    await addDoc(collection(db, 'orders', orderId, 'chat'), {
      text, sender: 'customer', timestamp: serverTimestamp()
    }).catch(err => toast.error('Failed to send'));
  };

  if (!order) return (
    <div className="h-screen flex items-center justify-center bg-bg-main text-primary italic font-black uppercase tracking-widest animate-pulse">
      Locating Packet...
    </div>
  );

  const steps: { status: OrderStatus; label: string; icon: any }[] = [
    { status: 'pending', label: 'Placed', icon: Clock },
    { status: 'preparing', label: 'Shop', icon: Box },
    { status: 'out-for-delivery', label: 'Riding', icon: Bike },
    { status: 'delivered', label: 'Delivered', icon: CheckCircle2 },
  ];

  const currentStepIndex = steps.findIndex(s => s.status === order.status);

  return (
    <div className="h-screen flex flex-col bg-bg-main max-w-md mx-auto relative overflow-hidden transition-colors duration-300">
      
      {/* Floating Controls */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex items-center justify-between pointer-events-none">
        <button 
          onClick={() => navigate('/')} 
          className="bg-white/90 backdrop-blur-md p-3.5 rounded-full shadow-2xl border border-gray-100 active:scale-90 transition-all pointer-events-auto"
        >
          <ArrowLeft size={24} className="text-gray-900" />
        </button>

        <div className="flex flex-col gap-3 pointer-events-auto">
          <button 
            onClick={handleRecenter}
            className={`p-3.5 rounded-full shadow-2xl border transition-all active:scale-90 ${autoFollow ? 'bg-primary text-white border-primary' : 'bg-white text-gray-700 border-gray-100'}`}
          >
            <Crosshair size={22} className={autoFollow ? 'animate-pulse' : ''} />
          </button>
        </div>
      </div>

      {/* Map Container (Full Height Background - Google Maps) */}
      <div className="absolute inset-0 z-0 h-[65vh] bg-gray-100">
        {showMap && GOOGLE_MAPS_API_KEY ? (
          <GoogleMapsProvider>
            <GoogleMap
              mapId={GOOGLE_MAPS_MAP_ID}
              defaultCenter={deliveryLatLng}
              defaultZoom={DEFAULT_ZOOM}
              gestureHandling="greedy"
              disableDefaultUI={true}
              zoomControl={false}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              style={{ height: '100%', width: '100%' }}
            >
              <GoogleMapController
                center={order.status === 'out-for-delivery' ? deliveryLatLng : storeLatLng}
                autoFollow={autoFollow}
                recenterSignal={recenterSignal}
                onUserInteraction={handleUserInteraction}
              />

              <CustomerMarkerWithInfo position={customerLatLng} address={order.address} />
              <ShopMarkerWithInfo position={storeLatLng} name={order.shopName || 'Zypto Store'} />

              <GoogleRouteRenderer
                origin={storeLatLng}
                destination={customerLatLng}
                travelMode="DRIVING"
                strokeColor={order.status === 'out-for-delivery' ? '#E23744' : '#64748b'}
                strokeWeight={order.status === 'out-for-delivery' ? 5 : 4}
                onRouteComputed={handleRouteComputed}
              />

              {order.status === 'out-for-delivery' && (
                <AdvancedMarker
                  position={deliveryLatLng}
                  zIndex={1000}
                  title={order.deliveryPartnerName || 'Delivery Rider'}
                >
                  <div
                    className="relative flex items-center justify-center transition-transform duration-500 ease-linear"
                    style={{ transform: `rotate(${riderHeading}deg)` }}
                  >
                    <div className="bg-primary p-2.5 rounded-full border-2 border-white shadow-2xl relative z-10">
                      <Bike size={20} className="text-white" />
                    </div>
                    <div className="absolute -inset-2 bg-primary/25 rounded-full animate-ping" />
                  </div>
                </AdvancedMarker>
              )}
            </GoogleMap>
          </GoogleMapsProvider>
        ) : GOOGLE_MAPS_API_KEY ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-gray-500">
            <Navigation size={32} className="text-primary mb-2 animate-pulse" />
            <p className="text-xs font-black uppercase tracking-widest">Loading Google Maps...</p>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3 bg-[#FFF8DB]">
            <div className="w-12 h-12 rounded-2xl bg-[#FFCE00] flex items-center justify-center shadow-sm">
              <Navigation size={24} className="text-[#131313]" />
            </div>
            <p className="text-xs font-black text-[#131313] uppercase tracking-wider">Live Order Status Active</p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${storePos[0]},${storePos[1]}&destination=${customerPos[0]},${customerPos[1]}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#131313] text-[#FFCE00] px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm"
            >
              View Route on Maps
            </a>
          </div>
        )}
        
        {/* Status Overlay Pill */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[500] w-max">
           <motion.div 
             initial={{ opacity: 0, y: -20 }}
             animate={{ opacity: 1, y: 0 }}
             className="bg-black/80 backdrop-blur-xl text-white px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-3 border border-white/20 blur-background"
           >
              <div className="w-2.5 h-2.5 bg-primary rounded-full animate-ping" />
              <span className="text-[11px] font-black uppercase tracking-widest leading-none">
                 {etaText}
              </span>
           </motion.div>
        </div>
      </div>

      {/* Content Container (Bottom Sheet) */}
      <div className="mt-auto relative z-10 flex flex-col pointer-events-none h-[65vh]">
        <div className="w-full pointer-events-auto h-full overflow-y-auto hide-scrollbar">
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 120 }}
            className="bg-white rounded-t-[3rem] shadow-[0_-20px_60px_-15px_rgba(0,0,0,0.15)] flex flex-col p-8 pt-6 min-h-full border-t border-gray-50"
          >
            {/* Grabber */}
            <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mb-8 shrink-0" />

            {/* Header Info */}
            <div className="flex items-start justify-between mb-8">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                   <h2 className="text-2xl font-black text-gray-900 leading-none tracking-tight">
                    {order.status === 'delivered' ? 'Delivered!' : 
                     order.status === 'out-for-delivery' ? 'On the way' :
                     'Preparing...'}
                   </h2>
                   <div className="bg-primary/10 px-2 py-1 rounded-md">
                      <span className="text-[10px] font-black text-primary uppercase">Live</span>
                   </div>
                </div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Order #{order.id.slice(-6).toUpperCase()} • Tracking Real-time
                </p>
              </div>

              {/* OTP Badge (Uber Style) */}
              <div 
                className="bg-gray-100 p-3 px-5 rounded-2xl flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-all border border-gray-200"
                onClick={() => setIsOtpRevealed(!isOtpRevealed)}
              >
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">PIN</span>
                  <span className="text-xl font-black text-gray-900 tracking-tighter">
                     {isOtpRevealed ? order.otp : '••••'}
                  </span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex gap-3 mb-8">
               <button 
                 onClick={() => navigate(`/invoice/${order.id}`)}
                 className="flex-1 bg-gray-50 border border-gray-100 py-4 rounded-2xl flex flex-col items-center gap-1.5 active:scale-95 transition-all"
               >
                 <FileText size={20} className="text-gray-400" />
                 <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Invoice</span>
               </button>
               
               <button 
                 onClick={() => setShowChat(true)}
                 className="flex-1 bg-gray-50 border border-gray-100 py-4 rounded-2xl flex flex-col items-center gap-1.5 active:scale-95 transition-all"
               >
                 <MessageSquare size={20} className="text-gray-400" />
                 <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Chat</span>
               </button>

               {order.deliveryPartnerPhone && (
                 <a 
                   href={`tel:${order.deliveryPartnerPhone}`}
                   className="flex-1 bg-primary py-4 rounded-2xl flex flex-col items-center gap-1.5 active:scale-95 transition-all shadow-xl shadow-primary/20"
                 >
                   <Phone size={20} className="text-white" />
                   <span className="text-[10px] font-black uppercase text-white tracking-widest">Call</span>
                 </a>
               )}
            </div>

            {/* Steps Viz */}
            <div className="flex justify-between relative mb-12 px-2">
              <div className="absolute top-6 left-0 right-0 h-0.5 bg-gray-100 -z-10" />
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
                className="absolute top-6 left-0 h-0.5 bg-primary -z-10 shadow-[0_0_10px_rgba(255,56,92,0.3)] transition-all duration-1000"
              />
              {steps.map((step, idx) => {
                 const stepIcon = step.icon;
                 const isActive = idx <= currentStepIndex;
                 const isCurrent = idx === currentStepIndex;
                 
                 return (
                   <div key={idx} className="flex flex-col items-center gap-3 w-1/4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 transition-all duration-500 ${
                        isActive ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-110' : 'bg-white border-gray-100 text-gray-300'
                      }`}>
                         {React.createElement(stepIcon, { size: 20 })}
                      </div>
                      <span className={`text-[10px] font-black uppercase tracking-tighter text-center leading-none ${isActive ? 'text-gray-900' : 'text-gray-300'}`}>
                         {step.label}
                      </span>
                   </div>
                 );
              })}
            </div>

            {/* Delivery Partner Profile Card */}
            {order.deliveryPartnerId && (
              <div className="mb-8 p-5 bg-gray-50/50 rounded-3xl border border-gray-100 flex items-center gap-4">
                 <div className="w-16 h-16 bg-white rounded-2xl border border-gray-100 p-1 shadow-sm overflow-hidden flex items-center justify-center">
                    {deliveryPartner?.photoURL ? (
                      <img src={deliveryPartner.photoURL} alt={order.deliveryPartnerName || 'Pilot'} className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      <Bike size={32} className="text-primary" />
                    )}
                 </div>
                 <div className="flex-1">
                    <h4 className="text-lg font-black text-gray-900 tracking-tight">{deliveryPartner?.name || order.deliveryPartnerName || 'Your Pilot'}</h4>
                    <div className="flex flex-col gap-1 mt-1">
                       <div className="flex items-center gap-2">
                         <span className="text-[10px] font-black text-primary uppercase">Zypto Verified</span>
                         <div className="w-1 h-1 bg-gray-300 rounded-full" />
                         <div className="flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-green-500 fill-green-500" />
                            <span className="text-[10px] font-black text-gray-400">4.9 ★</span>
                         </div>
                       </div>
                       {deliveryPartner?.phone && (
                         <span className="text-[10px] font-bold text-gray-500">📞 {deliveryPartner.phone}</span>
                       )}
                       {deliveryPartner?.bikeModel && (
                         <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">🏍️ {deliveryPartner.bikeModel} {deliveryPartner.licensePlate ? `• ${deliveryPartner.licensePlate}` : ''}</span>
                       )}
                    </div>
                 </div>
              </div>
            )}

            {/* Security Note */}
            <div className="mb-10 bg-indigo-50 p-5 rounded-3xl flex items-start gap-4">
               <ShieldCheck size={20} className="text-indigo-600 shrink-0 mt-0.5" />
               <div className="flex flex-col gap-1">
                  <p className="text-[11px] font-black text-indigo-900 uppercase tracking-tight">Packet Security Protocol</p>
                  <p className="text-[10px] text-indigo-700/70 font-bold leading-relaxed">
                    OTP is required for delivery completion. Do not share your PIN over call. Verification protects your order integrity.
                  </p>
               </div>
            </div>

            {/* Items List */}
            <div className="flex flex-col gap-6">
               <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">Packet Breakdown</h3>
               <div className="space-y-4">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between items-center group">
                       <div className="flex flex-col">
                          <span className="text-sm font-black text-gray-900 uppercase tracking-tighter">
                             {item.quantity} × {item.name}
                          </span>
                          {item.selectedVariant && (
                            <span className="text-[10px] font-black text-primary uppercase mt-1">{item.selectedVariant.name}</span>
                          )}
                       </div>
                       <span className="text-base font-black text-gray-900 tracking-tighter">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
               </div>
            </div>

            <div className="h-20" />
          </motion.div>
        </div>
      </div>

      {/* Chat Sidebar Overlay */}
      <AnimatePresence>
        {showChat && (
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed inset-0 z-[2000] bg-white flex flex-col"
          >
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button onClick={() => setShowChat(false)} className="p-3 bg-gray-50 rounded-2xl active:scale-90">
                  <ArrowLeft size={20} className="text-gray-900" />
                </button>
                <div>
                   <h3 className="text-sm font-black uppercase tracking-tight">Delivery Chat</h3>
                   <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                      <span className="text-[9px] font-black text-gray-400 uppercase">Partner Online</span>
                   </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
               {messages.map(msg => (
                 <div key={msg.id} className={`flex flex-col ${msg.sender === 'customer' ? 'items-end' : 'items-start'}`}>
                   <div className={`px-5 py-4 rounded-3xl text-sm font-bold shadow-sm max-w-[85%] ${
                     msg.sender === 'customer' ? 'bg-primary text-white rounded-tr-none' : 'bg-white text-gray-900 rounded-tl-none border border-gray-100'
                   }`}>
                     {msg.text}
                   </div>
                   <span className="text-[8px] font-black text-gray-400 uppercase mt-2 px-1">
                     {msg.timestamp?.seconds ? new Date(msg.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sending...'}
                   </span>
                 </div>
               ))}
               <div ref={chatEndRef} />
            </div>

            <div className="p-6 border-t border-gray-100 pb-10">
               <form onSubmit={handleSendMessage} className="flex gap-3">
                 <input 
                   type="text" 
                   value={newMessage}
                   onChange={e => setNewMessage(e.target.value)}
                   placeholder="Send a message..."
                   className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-4 text-sm font-bold focus:outline-none focus:border-primary transition-all"
                 />
                 <button type="submit" disabled={!newMessage.trim()} className="bg-primary text-white p-4 rounded-2xl shadow-xl shadow-primary/20 active:scale-95 disabled:grayscale">
                   <Zap size={24} className="fill-white" />
                 </button>
               </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invoice Modal Overlay */}
      <AnimatePresence>
        {showInvoice && (
          <Invoice order={order} onClose={() => setShowInvoice(false)} />
        )}
      </AnimatePresence>

      <PageTutorial pageName="tracking" />
    </div>
  );
};

export default OrderTracking;
