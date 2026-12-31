import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, MapPin, MessageCircle, Send, Instagram } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useProduct } from '../context/ProductContext';
import { useSafeBack } from '../lib/backHandler';

const Contact: React.FC = () => {
  const navigate = useNavigate();
  const safeBack = useSafeBack('/profile');
  const { shopSettings } = useProduct();
  
  const address = shopSettings?.shopAddress || 'Zypto HQ, Main Road, Sherghati, Bihar 824211';
  const phone = shopSettings?.shopPhone || '+91 9234999121';
  const email = shopSettings?.contactEmail || 'letszypto@gmail.com';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success('Message sent! We will get back to you soon.');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto pb-20">
      <div
        className="bg-white px-4 py-6 flex items-center gap-4 sticky top-0 z-40 border-b border-gray-100"
        style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
      >
        <button type="button" onClick={safeBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors active:scale-90">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-black text-gray-900 tracking-tight">Contact Us</h1>
      </div>

      <div className="p-6 space-y-8">
        <div className="grid grid-cols-1 gap-4">
          <a href={`tel:${phone}`} className="bg-white p-6 rounded-[2rem] shadow-soft border border-gray-100 flex items-center gap-5 active:scale-[0.98] transition-transform">
            <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-primary shadow-inner">
              <Phone size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Call Us</h3>
              <p className="text-lg font-black text-gray-900">{phone}</p>
            </div>
          </a>

          <a href={`mailto:${email}`} className="bg-white p-6 rounded-[2rem] shadow-soft border border-gray-100 flex items-center gap-5 active:scale-[0.98] transition-transform">
            <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 shadow-inner">
              <Mail size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Email Us</h3>
              <p className="text-lg font-black text-gray-900 break-all text-sm">{email}</p>
            </div>
          </a>

          <div className="bg-white p-6 rounded-[2rem] shadow-soft border border-gray-100 flex items-center gap-5">
            <div className="w-14 h-14 bg-green-100 rounded-2xl flex items-center justify-center text-green-600 shadow-inner">
              <MapPin size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Visit Us</h3>
              <p className="text-sm font-black text-gray-900 leading-tight">{address}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-gray-100">
          <div className="flex items-center gap-3 mb-8">
            <MessageCircle className="text-primary" size={24} />
            <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">Send a Message</h3>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Full Name</label>
              <input 
                type="text" 
                required
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-4 text-sm font-bold focus:border-primary/30 focus:bg-white transition-all outline-none"
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Message</label>
              <textarea 
                required
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-4 text-sm font-bold focus:border-primary/30 focus:bg-white transition-all outline-none min-h-[120px] resize-none"
                placeholder="How can we help you?"
              />
            </div>
            <button 
              type="submit"
              className="w-full bg-primary text-white py-5 rounded-2xl text-lg font-black shadow-2xl shadow-primary/30 flex items-center justify-center gap-3 active:scale-[0.98] transition-all"
            >
              Send Message <Send size={20} />
            </button>
          </form>
        </div>

        <div className="text-center pt-4">
          <a 
            href="https://www.instagram.com/sobaanashraf/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 text-pink-600 font-black uppercase tracking-widest text-[10px] hover:opacity-80 transition-all font-sans"
          >
            <Instagram size={14} /> Follow our Instagram @sobaanashraf
          </a>
        </div>
      </div>
    </div>
  );
};

export default Contact;
