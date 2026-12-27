import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Star, Check, MessageSquare, ChevronRight, Plus, Minus, Truck, ShoppingBag, Clock, Tag, Monitor } from 'lucide-react';
import { FoodItem, FoodVariant } from '../types';
import { useAppContext } from '../context/AppContext';
import { cn } from '../lib/utils';

interface FoodDetailModalProps {
  item: FoodItem | null;
  isOpen: boolean;
  onClose: () => void;
}

const FoodDetailModal: React.FC<FoodDetailModalProps> = ({ item, isOpen, onClose }) => {
  const { addToCart, cart, reviews, foodItems } = useAppContext();
  const [selectedVariant, setSelectedVariant] = useState<FoodVariant | undefined>(item?.variants?.[0]);
  const [selectedExtras, setSelectedExtras] = useState<any[]>([]);
  const [instructions, setInstructions] = useState('');

  const itemReviews = reviews.filter((r: any) => r.productId === item?.id);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const images = item.images && item.images.length > 0 ? item.images : [item.image];

  useEffect(() => {
    if (item) {
      setSelectedVariant(item.variants?.[0]);
      setSelectedExtras([]);
      setInstructions('');
      setSelectedImageIdx(0);
    }
  }, [item]);

  if (!item) return null;

  const toggleExtra = (extra: any) => {
    setSelectedExtras(prev => 
      prev.find(e => e.id === extra.id)
        ? prev.filter(e => e.id !== extra.id)
        : [...prev, extra]
    );
  };

  const handleAddToCart = () => {
    addToCart(item, selectedVariant, instructions, selectedExtras);
    onClose();
  };

  const totalPrice = (selectedVariant ? selectedVariant.price : item.price) + 
    selectedExtras.reduce((sum, e) => sum + e.price, 0);

  const filteredItems = foodItems.filter(f => f.categoryId === item?.categoryId && f.id !== item?.id).slice(0, 4);
  const isAvailable = item.available !== false && (item.stock === undefined || item.stock > 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-0 lg:p-4 overflow-hidden">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-md"
          />
          <motion.div 
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="bg-bg-card w-full h-full lg:h-auto lg:max-w-5xl lg:rounded-[3rem] overflow-hidden relative z-10 flex flex-col max-h-[100vh] lg:max-h-[90vh] shadow-2xl border border-border-subtle"
          >
            <button 
              onClick={onClose}
              className="absolute top-6 right-6 z-50 bg-bg-sub hover:bg-primary/10 p-2 rounded-full transition-all active:scale-90"
            >
              <X size={20} className="text-text-primary" />
            </button>

            <div className="overflow-y-auto flex-1 p-6 lg:p-10 hide-scrollbar scroll-smooth">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
                {/* Left Side: Images */}
                <div className="space-y-6">
                  {/* Breadcrumbs */}
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-text-muted uppercase tracking-[0.2em] mb-4">
                    <span className="hover:text-primary cursor-pointer">Home</span>
                    <ChevronRight size={10} />
                    <span className="hover:text-primary cursor-pointer truncate max-w-[80px]">{item.categoryId}</span>
                    <ChevronRight size={10} />
                    <span className="text-text-primary truncate">{item.name}</span>
                  </div>

                  <div className="aspect-square bg-white border border-border-subtle rounded-[3rem] overflow-hidden shadow-inner group relative flex items-center justify-center p-4 transition-all hover:border-primary/50">
                    <div
                      className="w-full h-full relative cursor-zoom-in overflow-hidden rounded-[2.5rem]"
                      onMouseEnter={() => setIsHovered(true)}
                      onMouseLeave={() => setIsHovered(false)}
                      onMouseMove={(e) => {
                        const target = e.currentTarget;
                        const { left, top, width, height } = target.getBoundingClientRect();
                        const x = ((e.clientX - left) / width) * 100;
                        const y = ((e.clientY - top) / height) * 100;
                        setZoomPos({ x, y });
                      }}
                    >
                      <motion.img 
                        key={selectedImageIdx}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        src={images[selectedImageIdx]} 
                        alt={item.name} 
                        className={cn(
                          "w-full h-full object-contain transition-opacity duration-300",
                          isHovered ? "opacity-0" : "opacity-100"
                        )}
                        style={{ imageRendering: 'auto' }}
                        referrerPolicy="no-referrer" 
                      />
                      
                      {isHovered && (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            backgroundImage: `url(${images[selectedImageIdx]})`,
                            backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                            backgroundSize: '220%', // Slightly less zoom for better clarity
                            backgroundRepeat: 'no-repeat',
                          }}
                        />
                      )}
                    </div>
                  </div>
                  
                  {/* Thumbnails */}
                  <div className="flex gap-4 justify-center py-2">
                    {images.map((img, i) => (
                      <motion.div 
                        key={i} 
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setSelectedImageIdx(i)}
                        className={cn(
                          "w-16 h-16 rounded-2xl overflow-hidden border-2 transition-all p-1.5 cursor-pointer bg-white shadow-soft",
                          selectedImageIdx === i ? "border-primary shadow-lg shadow-primary/20 scale-110" : "border-border-subtle hover:border-primary/40 opacity-70 hover:opacity-100"
                        )}
                      >
                        <img src={img} className="w-full h-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
                      </motion.div>
                    ))}
                  </div>

                  {/* Product Details Section */}
                  <div className="pt-10 border-t border-border-subtle hidden lg:block">
                    <h3 className="text-lg font-black text-text-primary mb-6 uppercase tracking-tight italic">Product Details</h3>
                    <div className="space-y-6">
                      <div className="bg-bg-sub/50 p-6 rounded-3xl border border-border-subtle">
                        <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-2">Description</span>
                        <p className="text-sm font-bold text-text-muted leading-relaxed uppercase tracking-tight italic">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-6">
                        <div>
                          <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Fat Profile</span>
                          <p className="text-sm font-bold text-text-primary">Full Cream</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Unit Type</span>
                          <p className="text-sm font-bold text-text-primary">{item.unit || 'Standard'}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setShowMoreDetails(!showMoreDetails)}
                        className="text-primary text-[11px] font-black uppercase tracking-widest flex items-center gap-2 group mt-4 w-full justify-between"
                      >
                        {showMoreDetails ? 'View less details' : 'View more details'}
                        <ChevronRight size={14} className={cn("transition-transform", showMoreDetails ? "rotate-90" : "group-hover:translate-x-1")} />
                      </button>
                      <AnimatePresence>
                        {showMoreDetails && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden mt-4 pt-4 border-t border-border-subtle grid grid-cols-2 gap-4"
                          >
                            <div>
                              <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Manufacturer</span>
                              <p className="text-sm font-bold text-text-primary">Zypto Foods Inc.</p>
                            </div>
                            <div>
                              <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Country of Origin</span>
                              <p className="text-sm font-bold text-text-primary">India</p>
                            </div>
                            <div>
                              <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Shelf Life</span>
                              <p className="text-sm font-bold text-text-primary">3 Days</p>
                            </div>
                            <div>
                              <span className="text-[10px] font-black text-text-muted uppercase tracking-widest block mb-1">Storage Info</span>
                              <p className="text-sm font-bold text-text-primary">Keep Refrigerated</p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Right Side: Info & Actions */}
                <div className="flex flex-col">
                  <div className="mb-8">
                    <h1 className="text-3xl sm:text-4xl font-black text-text-primary leading-tight mb-3 uppercase italic tracking-tighter">
                      {item.name}
                    </h1>
                    <div className="flex items-center gap-3">
                      <span className="bg-text-primary text-bg-card text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest shadow-lg">
                        {item.unit || '500 ml'}
                      </span>
                      <div className="flex items-center gap-1.5 bg-green-500/10 text-green-500 px-2.5 py-1 rounded-lg border border-green-500/20">
                        <span className="text-[11px] font-black">{item.rating || '4.8'}</span>
                        <Star size={10} className="fill-green-500" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-bg-sub/50 p-8 rounded-[3rem] border border-border-subtle shadow-inner mb-8">
                    <div className="flex items-end justify-between gap-6">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em] mb-2">ZYPTO BEST PRICE</span>
                        <div className="flex items-center gap-3">
                          <span className="text-4xl font-black text-text-primary tracking-tighter italic">₹{totalPrice}</span>
                          {item.discountPercentage && (
                            <span className="bg-primary text-black text-[10px] font-black px-2 py-1 rounded-md uppercase">-{item.discountPercentage}%</span>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mt-2 opacity-60">
                          (Inclusive of all taxes)
                        </p>
                      </div>
                      
                      <motion.button 
                        whileHover={isAvailable ? { scale: 1.05 } : {}}
                        whileTap={isAvailable ? { scale: 0.95 } : {}}
                        onClick={handleAddToCart}
                        disabled={!isAvailable}
                        className={cn(
                          "px-10 py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest transition-all shadow-2xl active:scale-95 flex items-center gap-3",
                          isAvailable 
                            ? "bg-green-600 text-white hover:bg-green-700 shadow-green-600/30" 
                            : "bg-gray-700 text-gray-500 cursor-not-allowed"
                        )}
                      >
                        {isAvailable ? (<><ShoppingBag size={18} /> Add to cart</>) : 'Out of stock'}
                      </motion.button>
                    </div>
                  </div>

                  {/* Options if variants exist */}
                  {item.variants && item.variants.length > 0 && (
                    <div className="mb-10">
                      <h3 className="text-xs font-black text-text-primary uppercase tracking-[0.2em] mb-5 px-2">Select Unit</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {item.variants.map((v) => (
                          <motion.button
                            key={v.id}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setSelectedVariant(v)}
                            className={cn(
                              "relative px-4 py-5 rounded-3xl border-2 transition-all flex flex-col items-center justify-center gap-1 shadow-soft",
                              selectedVariant?.id === v.id 
                                ? "border-green-600 bg-green-500/5 shadow-green-600/5" 
                                : "border-border-subtle hover:border-text-muted bg-bg-card"
                            )}
                          >
                            {v.discountPercentage && (
                              <div className="absolute -top-2 left-1/2 -translate-x-1/2 bg-blue-500 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter whitespace-nowrap z-10">
                                {v.discountPercentage}% OFF
                              </div>
                            )}
                            <span className={cn(
                              "text-[11px] font-bold uppercase tracking-tight text-center",
                              selectedVariant?.id === v.id ? "text-green-500" : "text-text-muted"
                            )}>{v.name}</span>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-sm font-black text-text-primary">₹{v.price}</span>
                              {v.mrp && v.mrp > v.price && (
                                <span className="text-[10px] text-text-muted line-through">₹{v.mrp}</span>
                              )}
                            </div>
                            {selectedVariant?.id === v.id && (
                              <div className="absolute -top-1 -right-1 bg-green-600 text-white p-1 rounded-full shadow-lg">
                                <Check size={8} strokeWidth={4} />
                              </div>
                            )}
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Why shop from Zypto? */}
                  <div className="mt-auto pt-8 border-t border-border-subtle">
                    <h3 className="text-xs font-black text-text-muted uppercase tracking-[0.3em] mb-8 italic">Why shop from Zypto?</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {[
                        { 
                          icon: <Clock size={20} className="text-primary" />,
                          title: "From Nearby Local Shops", 
                          desc: "Delivered quickly to your doorstep from connected shops near you.",
                          img: "https://images.unsplash.com/photo-1510519133417-c81409383f1e?w=800&q=80"
                        },
                        { 
                          icon: <Tag size={20} className="text-primary" />,
                          title: "Best Prices & Offers", 
                          desc: "Direct price from our manufacturers.",
                          img: "https://images.unsplash.com/photo-1554224155-1696413575b8?w=800&q=80"
                        },
                        { 
                          icon: <Monitor size={20} className="text-primary" />,
                          title: "Wide Assortment", 
                          desc: "30,000+ products across categories.",
                          img: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&q=80"
                        }
                      ].map((benefit, i) => (
                        <div key={i} className="flex flex-col gap-4 group">
                          <div className="relative h-20 rounded-2xl overflow-hidden border border-border-subtle shadow-soft group-hover:border-primary/50 transition-all">
                            <img 
                              src={benefit.img} 
                              alt={benefit.title} 
                              className="w-full h-full object-cover opacity-60 group-hover:scale-110 group-hover:opacity-100 transition-all duration-700" 
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-bg-card via-transparent to-transparent" />
                            <div className="absolute top-2 left-2 p-1.5 bg-white/90 backdrop-blur-md rounded-lg shadow-sm border border-border-subtle">
                              {benefit.icon}
                            </div>
                          </div>
                          <div>
                            <h4 className="text-[10px] font-black text-text-primary uppercase tracking-tight italic leading-tight mb-1">{benefit.title}</h4>
                            <p className="text-[9px] text-text-muted font-bold leading-relaxed uppercase tracking-tighter">
                              {benefit.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Similar Products */}
              <div className="mt-20 pt-16 border-t border-border-subtle">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-black text-text-primary uppercase italic tracking-tighter">Similar products</h3>
                  <button className="text-primary text-[10px] font-black uppercase tracking-[0.2em] hover:underline transition-all">View All</button>
                </div>
                <div className="flex gap-6 overflow-x-auto pb-8 scrollbar-hide -mx-2 px-2">
                  {filteredItems.map(similar => (
                    <motion.div 
                      key={similar.id} 
                      whileHover={{ y: -5 }}
                      className="min-w-[180px] group"
                    >
                      <div className="bg-bg-card rounded-[2rem] border border-border-subtle p-4 shadow-soft hover:shadow-xl transition-all cursor-pointer h-full flex flex-col relative overflow-hidden">
                        {similar.discountPercentage && (
                          <span className="absolute top-3 left-3 bg-primary text-black text-[8px] font-black px-1.5 py-0.5 rounded uppercase z-10">-{similar.discountPercentage}%</span>
                        )}
                        <div className="aspect-square mb-4 bg-[#f8f8f8] rounded-2xl p-4 flex items-center justify-center transition-colors">
                          <img src={similar.image} className="max-w-full max-h-full object-contain mix-blend-multiply group-hover:scale-110 transition-transform duration-500" />
                        </div>
                        <h4 className="text-[11px] font-black text-text-primary line-clamp-2 leading-tight uppercase tracking-tight mb-2 h-8">{similar.name}</h4>
                        <div className="flex items-center justify-between mt-auto">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-text-muted uppercase tracking-tighter">{similar.unit}</span>
                            <span className="text-sm font-black text-text-primary italic">₹{similar.price}</span>
                          </div>
                          <motion.button 
                            whileTap={{ scale: 0.9 }}
                            className="bg-green-600/10 text-green-600 border border-green-600/20 rounded-xl px-4 py-2 font-black text-[9px] uppercase tracking-widest hover:bg-green-600 hover:text-white transition-all shadow-sm"
                          >
                            Add
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default FoodDetailModal;
