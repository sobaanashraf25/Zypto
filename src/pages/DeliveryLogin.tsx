import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, doc, setDoc, getDoc, limit } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { db, auth } from '../firebase';
import { toast } from 'sonner';
import { Truck, Phone, Lock, ArrowLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppContext } from '../context/AppContext';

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
        console.log('Delivery Login: No user, signing in anonymously first for stability...');
        try {
          await signInAnonymously(auth);
        } catch (authErr) {
          console.warn('Delivery Login: Anon auth failed, but continuing query:', authErr);
        }
      }

      console.log('Searching for delivery partner with possible phones:', searchArray);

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
        console.log('Delivery Login: Query (Server) finished. Found:', snapshot.size, 'partners');
      } catch (queryErr) {
        console.warn('Delivery Login: getDocsFromServer failed, falling back to local getDocs...', queryErr);
        snapshot = await getDocs(q);
        console.log('Delivery Login: Query (Local) finished. Found:', snapshot.size, 'partners');
      }

      let partnerDoc = !snapshot.empty ? snapshot.docs[0] : null;

      if (!partnerDoc) {
        // Broad search fallback: query ALL active partners and filter client-side 
        // (Only used if phone lookup fails to find a slightly different format)
        console.log('No direct phone match, trying broad active partner search...');
        try {
          const qAll = query(collection(db, 'deliveryPartners'), where('active', '==', true));
          const allSnapshot = await getDocs(qAll);
          const rawClean = phone.trim().replace(/\D/g, '');
          
          partnerDoc = allSnapshot.docs.find(d => {
            const dp = d.data();
            const dpPhone = String(dp.phone || '').replace(/\D/g, '');
            return dpPhone.includes(rawClean) || rawClean.includes(dpPhone);
          }) || null;
          
          if (partnerDoc) {
            console.log('Found partner via broad client-side filter match:', partnerDoc.id);
          }
        } catch (broadErr) {
          console.error('Broad search error:', broadErr);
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

      if (!partnerData.active) {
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
        console.log('Attempting to update partner document:', partnerId, 'with UID:', currentUser.uid);
        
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
      navigate('/delivery-dashboard');
    } catch (error: any) {
      console.error('Login error:', error);
      toast.error('Login failed: ' + (error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-main max-w-md mx-auto flex flex-col">
      <div className="p-6">
        <button onClick={() => navigate('/')} className="p-2 bg-bg-sub rounded-full active:scale-90 transition-all border border-border-subtle">
          <ArrowLeft size={24} className="text-text-primary" />
        </button>
      </div>

      <div className="flex-1 px-8 flex flex-col justify-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12 text-center"
        >
          <div className="w-20 h-20 bg-primary/10 rounded-[2rem] flex items-center justify-center text-primary mx-auto mb-6">
            <Truck size={40} />
          </div>
          <h1 className="text-3xl font-black text-text-primary tracking-tight">{shopSettings?.shopName || 'Zypto'} Partner</h1>
          <p className="text-sm text-text-secondary mt-2 font-medium">Login to start your shift</p>
        </motion.div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[12px] font-black text-text-muted uppercase tracking-[0.2em] ml-1">Phone Number</label>
            <div className="flex items-center gap-3 bg-white border-2 border-border-strong rounded-2xl px-5 py-5 focus-within:border-primary transition-all shadow-sm">
              <Phone size={22} className="text-text-muted" />
              <input 
                type="tel" 
                required
                placeholder="REGISTRATION PHONE"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="bg-transparent flex-1 text-base font-black outline-none text-neutral-900 placeholder:text-neutral-400"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[12px] font-black text-text-muted uppercase tracking-[0.2em] ml-1">Security PIN / Password</label>
            <div className="flex items-center gap-3 bg-white border-2 border-border-strong rounded-2xl px-5 py-5 focus-within:border-primary transition-all shadow-sm">
              <Lock size={22} className="text-text-muted" />
              <input 
                type="password" 
                required
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="bg-transparent flex-1 text-base font-black outline-none text-neutral-900 placeholder:text-neutral-400"
              />
            </div>
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-5 rounded-[1.5rem] font-black text-lg shadow-2xl shadow-primary/30 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login Now'}
            {!loading && <ChevronRight size={24} />}
          </button>
        </form>

        <p className="text-center text-[10px] text-text-muted mt-12 font-bold uppercase tracking-widest leading-relaxed">
          By logging in, you agree to our<br />
          <span className="text-primary">Terms of Service</span> and <span className="text-primary">Privacy Policy</span>
        </p>
      </div>
    </div>
  );
};

export default DeliveryLogin;
