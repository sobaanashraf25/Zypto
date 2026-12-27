import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Mail, MapPin, Phone, Heart } from 'lucide-react';
import { useProduct } from '../context/ProductContext';

const Footer: React.FC = () => {
  const { shopSettings } = useProduct();

  const address = shopSettings?.shopAddress || 'Main Road, Sherghati, Bihar 824211';
  const phone = shopSettings?.shopPhone || '+91 9234999121';
  const email = shopSettings?.contactEmail || 'ashrafsobaan@gmail.com';

  return (
    <footer className="bg-neutral-900 text-white pt-14 pb-28 px-8 rounded-t-[2.5rem] shadow-2xl relative z-10 border-t border-white/5">
      <div className="max-w-md mx-auto space-y-10">
        <div className="space-y-4">
          <div className="flex flex-col">
            <h2 className="text-3xl font-display font-bold tracking-tighter leading-none text-white italic">Zypto</h2>
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mt-2.5">Sherghati • Bihar</span>
          </div>
          <p className="text-white/60 text-sm font-medium leading-relaxed">
            Delivering daily essentials and groceries from nearby local shops in minutes.
          </p>
          <a
            href="https://www.instagram.com/sobaanashraf/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-primary hover:text-black px-4 py-2.5 rounded-xl text-xs font-bold transition-colors border border-white/10"
          >
            <Instagram size={16} />
            <span>@sobaanashraf</span>
          </a>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-3">
            <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.3em]">Quick Links</h3>
            <ul className="space-y-2.5">
              <li><Link to="/about" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Contact Us</Link></li>
              <li><Link to="/delivery-policy" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Delivery Policy</Link></li>
              <li><Link to="/terms" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Terms</Link></li>
            </ul>
          </div>
          <div className="space-y-3">
            <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.3em]">Support</h3>
            <ul className="space-y-2.5">
              <li><Link to="/profile" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">My Profile</Link></li>
              <li><Link to="/orders" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Order Tracking</Link></li>
              <li><Link to="/favorites" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Favorites</Link></li>
              <li><Link to="/download-app" className="text-sm font-bold text-gray-300 hover:text-primary transition-colors">Install App</Link></li>
            </ul>
          </div>
        </div>

        <div className="space-y-3 pt-6 border-t border-white/5">
          <div className="flex items-center gap-3 text-gray-400">
            <MapPin size={15} className="text-primary shrink-0" />
            <span className="text-xs font-medium">{address}</span>
          </div>
          <a href={`tel:${phone}`} className="flex items-center gap-3 text-gray-400 hover:text-white transition-colors">
            <Phone size={15} className="text-primary shrink-0" />
            <span className="text-xs font-medium">{phone}</span>
          </a>
          <a href={`mailto:${email}`} className="flex items-center gap-3 text-gray-400 hover:text-white transition-colors">
            <Mail size={15} className="text-primary shrink-0" />
            <span className="text-xs font-medium">{email}</span>
          </a>
        </div>

        <div className="pt-6 text-center space-y-2">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] flex items-center justify-center gap-1.5">
            Made with <Heart size={10} className="text-primary fill-current" /> by <span className="text-white">Sobaan Ashraf</span>
          </p>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">
            © {new Date().getFullYear()} Zypto. All Rights Reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
