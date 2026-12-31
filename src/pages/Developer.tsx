import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Instagram, Mail, Star, ExternalLink, Code2, Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProduct } from '../context/ProductContext';
import { useSafeBack } from '../lib/backHandler';

const Developer: React.FC = () => {
  const navigate = useNavigate();
  const safeBack = useSafeBack('/profile');
  const { shopSettings } = useProduct();
  const contactEmail = shopSettings?.contactEmail || 'letszypto@gmail.com';

  return (
    <div className="min-h-screen bg-bg-main text-text-primary pb-24 max-w-md mx-auto">
      <div
        className="flex items-center gap-3 sticky top-0 bg-bg-glass backdrop-blur-xl border-b border-border-subtle z-10 px-4 py-4"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={safeBack}
          className="p-2.5 bg-bg-card border border-border-subtle rounded-xl shadow-soft active:scale-95 transition-transform"
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-black text-text-primary tracking-tight">Developer</h1>
      </div>

      <div className="p-4 space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-bg-card rounded-3xl p-7 shadow-soft border border-border-subtle text-center"
        >
          <div className="w-20 h-20 rounded-full bg-bg-sub border border-border-subtle mx-auto mb-4 flex items-center justify-center">
            <span className="text-2xl font-black text-text-primary tracking-tight">SA</span>
          </div>

          <h2 className="text-2xl font-black tracking-tight text-text-primary">Sobaan Ashraf</h2>
          <p className="text-[11px] font-bold text-text-muted uppercase tracking-[0.2em] mt-1">
            Founder &amp; Developer
          </p>

          <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t border-border-subtle text-xs font-semibold text-text-secondary">
            <Code2 size={15} className="text-accent" />
            <span>Zypto Sherghati</span>
          </div>
        </motion.div>

        <div className="bg-bg-card rounded-3xl p-5 border border-border-subtle shadow-soft space-y-2">
          <div className="flex items-center gap-2 text-text-primary">
            <Star size={16} className="text-primary" />
            <h3 className="text-xs font-black uppercase tracking-widest text-text-muted">About</h3>
          </div>
          <p className="text-sm text-text-secondary leading-relaxed">
            Zypto connects nearby local shops across Sherghati with families for fast, simple doorstep delivery.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-[10px] font-black text-text-muted uppercase tracking-[0.25em] px-1">Connect</h3>

          <a
            href="https://www.instagram.com/sobaanashraf"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between bg-text-primary text-white p-4 rounded-2xl shadow-soft active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-3">
              <Instagram size={18} />
              <span className="text-xs font-bold uppercase tracking-wider">Instagram</span>
            </div>
            <ExternalLink size={15} />
          </a>

          <div className="grid grid-cols-2 gap-3">
            <a
              href={`mailto:${contactEmail}`}
              className="flex items-center justify-center gap-2 bg-bg-card p-3.5 rounded-2xl border border-border-subtle text-text-primary font-bold text-xs uppercase tracking-wider active:scale-95 transition-transform"
            >
              <Mail size={16} />
              <span>Email</span>
            </a>
            <button
              onClick={() => navigate('/contact')}
              className="flex items-center justify-center gap-2 bg-bg-card p-3.5 rounded-2xl border border-border-subtle text-text-primary font-bold text-xs uppercase tracking-wider active:scale-95 transition-transform"
            >
              <Phone size={16} />
              <span>Contact</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Developer;
