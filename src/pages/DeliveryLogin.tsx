import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, doc, setDoc, getDoc, limit } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { db, auth } from '../firebase';
import { toast } from 'sonner';
import { Phone, Lock, ArrowLeft, ChevronRight, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { APP_MODE } from '../config';
import { performGoogleSignIn } from '../lib/googleAuth';
import { GoogleLogo } from '../components/GoogleLogo';

const DeliveryLogin: React.FC = () => {
  const { shopSettings } = useAppContext();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem('delivery_partner');
    if (saved) {
      navigate('/delivery-dashboard');
    }
  }, [navigate]);

    const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Normalize phone number: trim, remove non-digits
    let normalizedPhone = phone.trim().replace(/\D/g, '');
    
    // Remove leading zeros
    normalizedPhone = normalizedPhone.replace(/^0+/, '');
    
    if (!normalizedPhone) {
      toast.error('Please enter a valid phone number');
      setLoading(false);
      return;
    }

    // Comprehensive list of possible phone formats to search for
    const searchPhones = new Set<string>();
    searchPhones.add(normalizedPhone);
    
    if (normalizedPhone.length === 10) {
      searchPhones.add('91' + normalizedPhone);
      searchPhones.add('0' + normalizedPhone);
    } else if (normalizedPhone.length === 12 && normalizedPhone.startsWith('91')) {
      searchPhones.add(normalizedPhone.substring(2)); // 10 digit version
    } else if (normalizedPhone.length === 11 && normalizedPhone.startsWith('0')) {
      searchPhones.add(normalizedPhone.substring(1)); // 10 digit version
    }

    const searchArray = Array.from(searchPhones);

    try {
      // Ensure we have a base auth session for reliable firestore operations in some environments
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch {
          // Continue lookup with current session state
        }
      }

      // Try searching for the partner with a broad IN query
      const q = query(
        collection(db, 'deliveryPartners'), 
        where('phone', 'in', searchArray)
      );
      
      let snapshot;
      try {
        // Preferring getDocsFromServer for login to avoid stale cache issues
        const { getDocsFromServer } = await import('firebase/firestore');
        snapshot = await getDocsFromServer(q);
      } catch {
        snapshot = await getDocs(q);
      }

      let partnerDoc = !snapshot.empty ? snapshot.docs[0] : null;

      if (!partnerDoc) {
        // Broad search fallback: query ALL active partners and filter client-side 
        // (Only used if phone lookup fails to find a slightly different format)
        try {
          const qAll = query(collection(db, 'deliveryPartners'), where('active', '==', true));
          const allSnapshot = await getDocs(qAll);
          const rawClean = phone.trim().replace(/\D/g, '');
          
          partnerDoc = allSnapshot.docs.find(d => {
            const dp = d.data();
            const dpPhone = String(dp.phone || '').replace(/\D/g, '');
            return dpPhone.includes(rawClean) || rawClean.includes(dpPhone);
          }) || null;
        } catch {
          // Fallback search failed cleanly
        }
      }

      if (!partnerDoc) {
        // Final fallback for demo: Check if documents exist at all
        const qTest = query(collection(db, 'deliveryPartners'), limit(1));
        const testSnap = await getDocs(qTest);
        if (testSnap.empty) {
          throw new Error('No delivery partners exist in database. Please create one in Admin.');
        }
        throw new Error('Account not found for this phone number.');
      }

      const partnerId = partnerDoc.id;
      const partnerData = partnerDoc.data();
      
      // Allow login with either the set password or the partner ID
      const isPasswordMatch = partnerData.password === password || partnerId === password;
      
      if (!isPasswordMatch) {
        toast.error('Invalid password or Security PIN');
        setLoading(false);
        return;
      }

      if (partnerData.disabled === true || partnerData.isBanned === true) {
        toast.error('Your account is deactivated. Contact admin.');
        setLoading(false);
        return;
      }

      // Now ensure we are authenticated (Anonymous or existing)
      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          const cred = await signInAnonymously(auth);
          currentUser = cred.user;
        } catch (anonError: any) {
          console.error('Anon auth error:', anonError);
          toast.error('Authentication failed. Please check your connection.');
          setLoading(false);
          return;
        }
      }

      if (!currentUser) {
        toast.error('Failed to establish a secure session.');
        setLoading(false);
        return;
      }
      
      // Link current UID to partner document
      try {
        const sessionId = Math.random().toString(36).substring(7);
        
        // Use a less restrictive approach for the demo to ensure functionality
        await updateDoc(doc(db, 'deliveryPartners', partnerId), {
          authUid: currentUser.uid,
          lastLogin: new Date().toISOString(),
          sessionId: sessionId
        });
        
        // Store delivery session in localStorage with the REAL authUid
        localStorage.setItem('delivery_partner', JSON.stringify({
          id: partnerId,
          ...partnerData,
          authUid: currentUser.uid,
          sessionId: sessionId
        }));

        // Also update the users collection using the CURRENT session UID
        await setDoc(doc(db, 'users', currentUser.uid), {
          uid: currentUser.uid,
          name: partnerData.name,
          phone: partnerData.phone,
          role: 'delivery',
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (setDocError) {
        console.error('Set user role error:', setDocError);
        // We'll continue anyway because localStorage might suffice for the session
      }
      
      toast.success('Login successful!');
      navigate('/delivery-dashboard', { replace: true });
    } catch (error: any) {
      console.error('Login error:', error);
      toast.error('Login failed: ' + (error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRiderLogin = async () => {
    setLoading(true);
    try {
      const authRes = await performGoogleSignIn();
      if (authRes.cancelled || !authRes.user) return;
      const gUser = authRes.user;
      const gEmail = String(gUser.email || '').trim().toLowerCase();

      if (!gEmail) {
        await auth.signOut().catch(() => {});
        toast.error('Could not read your Google email address.');
        return;
      }

      const allPartnersSnap = await getDocs(collection(db, 'deliveryPartners'));
      const matchedDoc = allPartnersSnap.docs.find(
        (d) => String(d.data().email || '').trim().toLowerCase() === gEmail
      );

      if (!matchedDoc) {
        await auth.signOut().catch(() => {});
        toast.error('No rider account is linked to this Google email. Ask Admin to add your email.');
        return;
      }

      const partnerData = matchedDoc.data();
      if (partnerData.disabled === true || partnerData.isBanned === true) {
        await auth.signOut().catch(() => {});
        toast.error('Your account is deactivated. Contact admin.');
        return;
      }

      const sessionId = Math.random().toString(36).substring(2) + Date.now().toString(36);
      await setDoc(
        doc(db, 'users', gUser.uid),
        {
          uid: gUser.uid,
          name: partnerData.name || gUser.displayName || '',
          phone: partnerData.phone || '',
          email: gEmail,
          role: 'delivery',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      await updateDoc(doc(db, 'deliveryPartners', matchedDoc.id), {
        authUid: gUser.uid,
        lastLogin: new Date().toISOString(),
        sessionId,
      });

      localStorage.setItem(
        'delivery_partner',
        JSON.stringify({
          id: matchedDoc.id,
          ...partnerData,
          authUid: gUser.uid,
          sessionId,
        })
      );

      toast.success('Login successful!');
      navigate('/delivery-dashboard', { replace: true });
    } catch (error: any) {
      toast.error(error?.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#131313] max-w-md mx-auto flex flex-col relative overflow-x-clip font-sans">
      {/* Dark Brand Hero */}
      <div
        className="shrink-0 relative flex flex-col items-center justify-center px-6 pb-8 text-center"
        style={{ paddingTop: 'max(2.75rem, calc(env(safe-area-inset-top, 0px) + 1.5rem))' }}
      >
        {APP_MODE !== 'delivery' && (
          <button
            type="button"
            onClick={() => navigate('/')}
            className="absolute left-5 p-2 bg-white/10 hover:bg-white/20 rounded-full active:scale-95 transition-all text-white"
            style={{ top: 'max(1rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))' }}
          >
            <ArrowLeft size={20} />
          </button>
        )}

        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full bg-[#FDD017]/15 blur-3xl" />

        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl shadow-[0_14px_40px_rgba(255,206,0,0.3)] ring-2 ring-[#FFCE00]/40 overflow-hidden bg-[#FFCE00] mb-4"
        >
          <img
            src="/zypto-logo.png"
            alt="Zypto Rider"
            className="w-full h-full object-cover"
            draggable={false}
          />
        </motion.div>

        <h1 className="relative text-3xl font-black text-white tracking-tight">
          {APP_MODE === 'delivery' ? 'Zypto Rider' : `${shopSettings?.shopName || 'Zypto'} Rider`}
        </h1>
        <p className="relative text-[11px] font-extrabold tracking-[0.28em] text-[#FDD017] uppercase mt-1">
          DELIVERY PARTNER APP
        </p>
      </div>

      {/* Rounded White Sheet */}
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="flex-1 bg-white rounded-t-[2rem] shadow-[0_-12px_40px_rgba(0,0,0,0.25)] px-5 sm:px-7 pt-7 flex flex-col"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black text-[#131313] tracking-tight">Start your shift</h2>
          <p className="text-sm font-medium text-neutral-500 mt-1">Sign in to receive orders</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-neutral-500 uppercase tracking-wider ml-1">
              Phone Number
            </label>
            <div className="flex items-center gap-3 bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3.5 focus-within:bg-white focus-within:border-[#131313] transition-all">
              <Phone size={18} className="text-neutral-400 shrink-0" />
              <input
                type="tel"
                required
                placeholder="Registered phone number"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="bg-transparent flex-1 text-sm font-bold outline-none text-[#131313] placeholder:text-neutral-400"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-neutral-500 uppercase tracking-wider ml-1">
              Security PIN / Password
            </label>
            <div className="flex items-center gap-3 bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3.5 focus-within:bg-white focus-within:border-[#131313] transition-all">
              <Lock size={18} className="text-neutral-400 shrink-0" />
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="bg-transparent flex-1 text-sm font-bold outline-none text-[#131313] placeholder:text-neutral-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer mt-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Signing in...' : 'Start Shift'}</span>
            {!loading && <ChevronRight size={20} />}
          </button>
        </form>

        <div className="flex items-center gap-3 my-4">
          <div className="h-[1px] bg-neutral-200 flex-1" />
          <span className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-widest">Or</span>
          <div className="h-[1px] bg-neutral-200 flex-1" />
        </div>

        <button
          type="button"
          onClick={handleGoogleRiderLogin}
          disabled={loading}
          className="w-full bg-white hover:bg-neutral-50 border-2 border-neutral-200 text-[#131313] py-3.5 rounded-2xl font-bold text-sm active:scale-[0.98] transition-all shadow-sm flex items-center justify-center gap-2.5 disabled:opacity-70 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#0C831F]" />
          ) : (
            <GoogleLogo className="w-5 h-5" />
          )}
          <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <div className="mt-auto pt-6 space-y-3">
          <p className="text-[11px] text-neutral-400 text-center font-medium leading-relaxed">
            By continuing, you agree to our{' '}
            <span className="font-bold text-neutral-600 underline">Terms of Service</span>
            {' & '}
            <span className="font-bold text-neutral-600 underline">Privacy Policy</span>
          </p>
          <div className="flex justify-center gap-6 pt-1">
            <div className="flex items-center gap-1.5 opacity-50">
              <ShieldCheck size={13} className="text-[#131313]" />
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-[#131313]">Secure</span>
            </div>
            <div className="flex items-center gap-1.5 opacity-50">
              <Zap size={13} className="text-[#131313]" />
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-[#131313]">Instant</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default DeliveryLogin;
