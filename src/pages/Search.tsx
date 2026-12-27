import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, ArrowLeft, X, TrendingUp, Clock, ChevronRight } from 'lucide-react';
import FoodCard from '../components/FoodCard';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';
import CartBar from '../components/CartBar';
import { cn } from '../lib/utils';

const Search = () => {
  const { foodItems: dbFoodItems, categories: dbCategories, coupons } = useAppContext();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const displayFoodItems = dbFoodItems;

  const filteredItems = query 
    ? displayFoodItems.filter(item => 

        item.name.toLowerCase().includes(query.toLowerCase()) || 
        item.description.toLowerCase().includes(query.toLowerCase()) ||
        dbCategories.find(c => c.id === item.categoryId)?.name.toLowerCase().includes(query.toLowerCase()) ||
        dbCategories.flatMap(c => c.subCategories || []).find(sc => sc.id === item.subCategoryId)?.name.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const filteredCategories = query
    ? dbCategories.filter(c => c.name.toLowerCase().includes(query.toLowerCase()))
    : [];

  const filteredCoupons = query.toLowerCase().includes('coupon') || query.toLowerCase().includes('offer') || query.length > 2
    ? coupons.filter(c => c.active && c.code.toLowerCase().includes(query.toLowerCase()))
    : [];

  const recentSearches = ['Milk', 'Bread', 'Chips', 'Onion', 'Tomato', 'Curd'];
  const trendingDishes = ['Amul Taaza Milk', "Lay's Classic Chips", 'Maggi Noodles', 'Surf Excel Matic'];

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300 overflow-x-clip">
      {/* Search Header */}
      <div className="sticky top-0 z-[100] bg-bg-main/80 backdrop-blur-3xl border-b border-border-subtle transition-all duration-300">
        <div className="max-w-md mx-auto px-5 pt-6 pb-6">
          <div className="flex items-center gap-4 mb-6 transition-all">
            <button 
              onClick={() => navigate(-1)} 
              className="p-3 bg-bg-card text-text-primary rounded-2xl shadow-soft hover:shadow-medium transition-all active:scale-90 border border-border-subtle"
            >
              <ArrowLeft size={18} />
            </button>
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
              placeholder="Search for 'milk', 'bread', 'chips'..." 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-bg-sub border-2 border-border-subtle rounded-[1.5rem] pl-14 pr-12 py-4.5 text-sm font-black outline-none focus:border-primary/40 focus:ring-8 focus:ring-primary/5 transition-all placeholder:text-text-muted placeholder:font-bold text-text-primary shadow-inner"
              autoFocus
            />
            <AnimatePresence>
              {query && (
                <motion.button 
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={() => setQuery('')} 
                  className="absolute inset-y-0 right-6 flex items-center p-2 bg-bg-card rounded-full my-auto h-8 w-8 justify-center active:scale-90 transition-all border border-border-subtle shadow-soft"
                >
                  <X size={14} className="text-text-primary" />
                </motion.button>
              )}
            </AnimatePresence>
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
                  {dbCategories.slice(0, 8).map((cat) => (
                    <button 
                      key={cat.id}
                      onClick={() => setQuery(cat.name)}
                      className="flex flex-col items-center gap-2 group"
                    >
                      <div className="w-16 h-16 bg-white rounded-2xl border-2 border-border-subtle group-hover:border-primary/40 p-2 transition-all shadow-soft group-hover:shadow-medium overflow-hidden">
                        <img src={cat.image} className="w-full h-full object-contain group-hover:scale-110 transition-transform" />
                      </div>
                      <span className="text-[9px] font-black text-text-primary uppercase tracking-tighter text-center line-clamp-1">{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Searches */}
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="bg-bg-sub p-2 rounded-xl border border-border-subtle shadow-inner">
                    <Clock size={14} className="text-text-muted" />
                  </div>
                  <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Recently Searched</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((s) => (
                    <button 
                      key={s} 
                      onClick={() => setQuery(s)}
                      className="bg-white border border-border-subtle px-4 py-2 rounded-xl text-[10px] font-bold text-text-primary uppercase tracking-wider hover:bg-primary/5 active:scale-95 transition-all shadow-sm"
                    >
                      {s}
                    </button>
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
                          <img src={cat.image} alt={cat.name} className="w-full h-full object-cover rounded-[2rem]" />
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

              {/* Food Items Results */}
              {filteredItems.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">
                      Dishes Found ({filteredItems.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {filteredItems.map((item) => (
                      <FoodCard key={item.id} item={item} />
                    ))}
                  </div>
                </div>
              ) : filteredCategories.length === 0 && filteredCoupons.length === 0 ? (
                <div className="h-[50vh] flex flex-col items-center justify-center text-center p-10">
                  <div className="w-32 h-32 bg-bg-sub rounded-full flex items-center justify-center mb-8 shadow-inner">
                    <SearchIcon size={56} className="text-text-muted opacity-20" />
                  </div>
                  <h3 className="text-2xl font-black text-text-primary uppercase tracking-tight">No match found</h3>
                  <p className="text-sm text-text-muted mt-3 font-medium leading-relaxed max-w-[240px] mx-auto">Try searching for simple keywords like 'Pizza' or 'Burger'.</p>
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <CartBar />
    </div>
  );
};

export default Search;
