import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, ArrowLeft, X, TrendingUp, Clock, ChevronRight, Mic, MicOff } from 'lucide-react';
import FoodCard from '../components/FoodCard';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { smartSearchItems, smartSearchCategories } from '../lib/smartSearch';
import { useSafeBack } from '../lib/backHandler';
import { getCardImageUrl, normalizeImageUrl } from '../lib/imageQuality';

const RECENT_SEARCH_KEY = 'zypto_recent_searches';
const DEFAULT_RECENT = ['Milk', 'Bread', 'Chips', 'Onion', 'Tomato', 'Curd'];
const FALLBACK_CAT_IMG = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="18" fill="#F4F6F9"/><rect x="34" y="42" width="52" height="44" rx="10" fill="#DDE5EE"/><path d="M46 42v-4a14 14 0 0 1 28 0v4" fill="none" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/></svg>'
)}`;

const Search = () => {
  const { foodItems: dbFoodItems, categories: dbCategories, coupons } = useAppContext();
  const [query, setQuery] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | 'offers' | 'low-price' | 'under99'>('all');
  const [isListening, setIsListening] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_SEARCH_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_RECENT;
    } catch {
      return DEFAULT_RECENT;
    }
  });
  const navigate = useNavigate();
  const safeBack = useSafeBack('/');

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setRecentSearches((prev) => {
        const next = [trimmed, ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
        try {
          localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
        } catch {
          // ignore storage failure
        }
        return next;
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [query]);

  const handleVoiceSearch = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info('Voice search is not supported on this device browser');
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsListening(true);
      recognition.onresult = (event: any) => {
        const spoken = event?.results?.[0]?.[0]?.transcript || '';
        if (spoken) {
          setQuery(spoken);
          toast.success(`Searching "${spoken}"`);
        }
        setIsListening(false);
      };
      recognition.onerror = () => {
        setIsListening(false);
        toast.error('Could not hear clear voice. Try again.');
      };
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const displayFoodItems = dbFoodItems;

  const { results: baseFilteredItems, canonicalHint } = query.trim()
    ? smartSearchItems(displayFoodItems, dbCategories, query)
    : { results: [], canonicalHint: null };

  const filteredItems = useMemo(() => {
    const list = [...baseFilteredItems];
    if (resultFilter === 'offers') {
      return list.filter((i: any) => (i.discountPercentage || 0) > 0);
    }
    if (resultFilter === 'under99') {
      return list.filter((i: any) => Number(i.price) <= 99);
    }
    if (resultFilter === 'low-price') {
      return list.sort((a: any, b: any) => Number(a.price) - Number(b.price));
    }
    return list;
  }, [baseFilteredItems, resultFilter]);

  const filteredCategories = query.trim()
    ? smartSearchCategories(dbCategories, query)
    : [];

  const filteredCoupons = query.toLowerCase().includes('coupon') || query.toLowerCase().includes('offer') || query.length > 2
    ? coupons.filter(c => c.active && c.code.toLowerCase().includes(query.toLowerCase()))
    : [];

  const trendingDishes = ['Amul Taaza Milk', "Lay's Classic Chips", 'Maggi Noodles', 'Surf Excel Matic'];

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300 overflow-x-clip">
      {/* Search Header */}
      <div
        className="sticky top-0 z-[100] bg-bg-main/80 backdrop-blur-3xl border-b border-border-subtle transition-all duration-300"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-md mx-auto px-5 pt-4 pb-6">
          <div className="flex items-center gap-4 mb-6 transition-all">
            <motion.button 
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={safeBack} 
              aria-label="Go back"
              className="p-3 bg-bg-card text-text-primary rounded-2xl shadow-soft hover:shadow-medium transition-all border border-border-subtle"
            >
              <ArrowLeft size={18} />
            </motion.button>
            <div className="flex flex-col">
              <h1 className="text-xl font-black text-text-primary tracking-tight leading-none italic uppercase">Quick Search</h1>
              <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mt-1">Free Delivery on ₹99+</span>
            </div>
          </div>
          
          <div className="relative group px-1">
            <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none z-10">
              <SearchIcon size={18} className="text-primary group-focus-within:scale-110 transition-transform stroke-[3]" />
            </div>
            <input 
              type="text" 
              placeholder="Search 'milk', 'dudh', 'doodh', 'chini'..." 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-bg-sub border-2 border-border-subtle rounded-[1.5rem] pl-14 pr-20 py-4.5 text-sm font-black outline-none focus:border-primary/40 focus:ring-8 focus:ring-primary/5 transition-all placeholder:text-text-muted placeholder:font-bold text-text-primary shadow-inner"
              autoFocus
            />
            <div className="absolute inset-y-0 right-4 flex items-center gap-1.5">
              <AnimatePresence>
                {query && (
                  <motion.button 
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => setQuery('')} 
                    aria-label="Clear search"
                    className="p-2 bg-bg-card rounded-full h-8 w-8 flex items-center justify-center active:scale-90 transition-all border border-border-subtle shadow-soft"
                  >
                    <X size={14} className="text-text-primary" />
                  </motion.button>
                )}
              </AnimatePresence>
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={handleVoiceSearch}
                aria-label="Voice search"
                className={cn(
                  'p-2 rounded-full h-8 w-8 flex items-center justify-center transition-all border shadow-soft',
                  isListening
                    ? 'bg-red-500 text-white border-red-500'
                    : 'bg-bg-card text-text-primary border-border-subtle'
                )}
              >
                {isListening ? <MicOff size={14} /> : <Mic size={14} />}
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <AnimatePresence mode="wait">
          {!query ? (
            <motion.div 
              key="suggestions"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-10"
            >
              {/* Hot Categories Grid */}
              <div>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Popular Categories</h2>
                  <ChevronRight size={16} className="text-primary" />
                </div>
                <div className="grid grid-cols-4 gap-4">
                  {dbCategories.slice(0, 8).map((cat) => {
                    const catImg = getCardImageUrl(normalizeImageUrl(cat.image)) || FALLBACK_CAT_IMG;
                    return (
                      <motion.button 
                        key={cat.id}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setQuery(cat.name)}
                        className="flex flex-col items-center gap-2 group"
                      >
                        <div className="w-16 h-16 bg-white rounded-2xl border-2 border-border-subtle group-hover:border-primary/40 p-2 transition-all shadow-soft group-hover:shadow-medium overflow-hidden">
                          <img
                            src={catImg}
                            alt={cat.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (e.currentTarget.src !== FALLBACK_CAT_IMG) e.currentTarget.src = FALLBACK_CAT_IMG;
                            }}
                            className="w-full h-full object-contain group-hover:scale-110 transition-transform"
                          />
                        </div>
                        <span className="text-[9px] font-black text-text-primary uppercase tracking-tighter text-center line-clamp-1">{cat.name}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Searches */}
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="bg-bg-sub p-2 rounded-xl border border-border-subtle shadow-inner">
                      <Clock size={14} className="text-text-muted" />
                    </div>
                    <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Recently Searched</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRecentSearches(DEFAULT_RECENT);
                      try { localStorage.removeItem(RECENT_SEARCH_KEY); } catch {}
                    }}
                    className="text-[10px] font-bold text-text-muted hover:text-text-primary uppercase tracking-wider"
                  >
                    Reset
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((s) => (
                    <motion.button 
                      key={s} 
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setQuery(s)}
                      className="bg-white border border-border-subtle px-4 py-2 rounded-xl text-[10px] font-bold text-text-primary uppercase tracking-wider hover:bg-primary/5 transition-all shadow-sm"
                    >
                      {s}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Trending */}
              <div className="pb-20">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-primary p-2 rounded-xl shadow-large shadow-primary/20">
                    <TrendingUp size={14} className="text-white" />
                  </div>
                  <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Trending Now</h2>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {trendingDishes.map((d, i) => (
                    <button 
                      key={d} 
                      onClick={() => setQuery(d)}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-[2rem] border border-border-subtle transition-all active:scale-95 text-left group",
                        i % 2 === 0 ? "bg-primary/5" : "bg-accent/5"
                      )}
                    >
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-border-subtle group-hover:rotate-6 transition-transform">
                        <SearchIcon size={16} className={i % 2 === 0 ? "text-primary" : "text-accent"} />
                      </div>
                      <span className="text-[11px] font-black text-text-primary uppercase leading-tight line-clamp-2">{d}</span>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-10"
            >
              {/* Categories Results */}
              {filteredCategories.length > 0 && (
                <div>
                  <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em] mb-6">Found in Categories</h2>
                  <div className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar -mx-2 px-2">
                    {filteredCategories.map((cat) => (
                      <button 
                        key={cat.id}
                        onClick={() => setQuery(cat.name)}
                        className="flex-shrink-0 flex flex-col items-center gap-3 group"
                      >
                        <div className="w-20 h-20 rounded-[2.5rem] overflow-hidden border-2 border-border-subtle shadow-medium group-hover:border-primary group-active:scale-90 transition-all p-1">
                          <img
                            src={getCardImageUrl(normalizeImageUrl(cat.image)) || FALLBACK_CAT_IMG}
                            alt={cat.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (e.currentTarget.src !== FALLBACK_CAT_IMG) e.currentTarget.src = FALLBACK_CAT_IMG;
                            }}
                            className="w-full h-full object-cover rounded-[2rem]"
                          />
                        </div>
                        <span className="text-[10px] font-black text-text-primary uppercase tracking-widest">{cat.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Coupons Results */}
              {filteredCoupons.length > 0 && (
                <div className="bg-primary/5 rounded-[2.5rem] p-8 border border-dashed border-primary/30 shadow-medium">
                  <h2 className="text-[11px] font-black text-primary uppercase tracking-[0.25em] mb-6 flex items-center gap-3">
                    <TrendingUp size={16} /> Promo Codes Found
                  </h2>
                  <div className="space-y-4">
                    {filteredCoupons.map((c) => (
                      <div key={c.id} className="flex items-center justify-between bg-bg-card p-5 rounded-3xl border border-border-subtle shadow-soft transition-transform hover:scale-[1.02]">
                        <div className="flex items-center gap-4">
                          <div className="bg-primary/10 p-3 rounded-2xl">
                            <Clock size={18} className="text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-text-primary uppercase tracking-widest mb-0.5">{c.code}</p>
                            <p className="text-[10px] text-green-600 font-bold uppercase tracking-widest">
                              {c.discountType === 'percentage' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(c.code);
                            toast.success('Code copied!');
                            navigate('/cart');
                          }}
                          className="text-[10px] font-black text-primary uppercase tracking-widest bg-primary/10 px-4 py-2.5 rounded-xl border border-primary/20 hover:bg-primary hover:text-white transition-all active:scale-95"
                        >
                          Use Now
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Food Items Results + Sort/Filter Bar */}
              {baseFilteredItems.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em] tabular-nums">
                      Items Found ({filteredItems.length})
                    </h2>
                    {canonicalHint && (
                      <span className="text-[11px] font-semibold text-accent">
                        Showing "{canonicalHint}"
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'offers', label: 'Deals %' },
                        { id: 'under99', label: 'Under ₹99' },
                        { id: 'low-price', label: 'Lowest Price' },
                      ] as const
                    ).map((f) => {
                      const active = resultFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setResultFilter(f.id)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors',
                            active
                              ? 'bg-[#131313] text-white'
                              : 'bg-white border border-border-subtle text-text-secondary'
                          )}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  {filteredItems.length > 0 ? (
                    <div className="grid grid-cols-2 gap-4">
                      {filteredItems.map((item) => (
                        <FoodCard key={item.id} item={item} />
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl p-6 text-center border border-border-subtle">
                      <p className="text-xs font-bold text-text-secondary">No items match this filter</p>
                      <button
                        type="button"
                        onClick={() => setResultFilter('all')}
                        className="mt-2 text-xs font-black text-accent"
                      >
                        Reset filter
                      </button>
                    </div>
                  )}
                </div>
              ) : filteredCategories.length === 0 && filteredCoupons.length === 0 ? (
                <div className="h-[50vh] flex flex-col items-center justify-center text-center p-10">
                  <div className="w-32 h-32 bg-bg-sub rounded-full flex items-center justify-center mb-8 shadow-inner">
                    <SearchIcon size={56} className="text-text-muted opacity-20" />
                  </div>
                  <h3 className="text-2xl font-black text-text-primary uppercase tracking-tight">No match found</h3>
                  <p className="text-sm text-text-muted mt-3 font-medium leading-relaxed max-w-[240px] mx-auto">Try searching for 'milk', 'dudh', 'chini', or 'aloo'.</p>
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Search;
