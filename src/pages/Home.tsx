import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, Store, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import FoodCard from '../components/FoodCard';
import { cn } from '../lib/utils';
import { filterItemsByNearbyShops, getNearbyShops } from '../lib/shops';

const FALLBACK_CAT_IMG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=300&q=80';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const {
    categories: dbCategories,
    foodItems: dbFoodItems,
    shops: dbShops,
    banners: dbBanners,
    userLocation,
    language,
    loading,
  } = useAppContext();

  const isHindi = language === 'hindi';
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const bannerScrollRef = useRef<HTMLDivElement>(null);

  const nearbyShops = useMemo(
    () => getNearbyShops(dbShops || [], userLocation),
    [dbShops, userLocation]
  );

  const nearbyItems = useMemo(
    () => filterItemsByNearbyShops(dbFoodItems || [], nearbyShops, selectedShopId),
    [dbFoodItems, nearbyShops, selectedShopId]
  );

  const activeCategory = useMemo(
    () => (dbCategories || []).find((c: any) => c.id === selectedCategory) || null,
    [dbCategories, selectedCategory]
  );

  const activeBanners = useMemo(
    () => (dbBanners || []).filter((b: any) => b.active && b.type !== 'video' && b.image),
    [dbBanners]
  );

  const categoryItems = useMemo(() => {
    if (!selectedCategory) return nearbyItems;
    return nearbyItems.filter((item: any) => item.categoryId === selectedCategory);
  }, [nearbyItems, selectedCategory]);

  // Group horizontal Blinkit-style shelves by category (only non-empty categories)
  const categoryShelves = useMemo(() => {
    return (dbCategories || [])
      .map((cat: any) => ({
        cat,
        items: nearbyItems.filter((item: any) => item.categoryId === cat.id && item.stock !== 0),
      }))
      .filter((shelf: any) => shelf.items.length > 0)
      .slice(0, 4);
  }, [dbCategories, nearbyItems]);

  const handleBannerScroll = () => {
    const el = bannerScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeBannerIdx) setActiveBannerIdx(idx);
  };

  if (loading) {
    return (
      <div className="pb-32 min-h-screen bg-bg-main max-w-md mx-auto p-4 space-y-5">
        <div className="h-36 rounded-2xl bg-bg-sub animate-pulse" />
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-bg-sub animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-bg-sub animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="pb-44 min-h-screen relative bg-bg-card max-w-md mx-auto px-4 pt-3 space-y-6">
      <AnimatePresence mode="wait">
        {!selectedCategory ? (
          <motion.div
            key="home-main"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="space-y-6"
          >
            {/* Real Admin Banner Carousel with subtle dot indicator */}
            {activeBanners.length > 0 && (
              <div className="space-y-2">
                <div
                  ref={bannerScrollRef}
                  onScroll={handleBannerScroll}
                  className="flex gap-3 overflow-x-auto hide-scrollbar -mx-4 px-4 snap-x snap-mandatory"
                >
                  {activeBanners.map((banner: any) => (
                    <div
                      key={banner.id}
                      className="shrink-0 w-full snap-center rounded-2xl overflow-hidden border border-border-subtle shadow-soft aspect-[21/9] bg-bg-sub"
                    >
                      <img
                        src={banner.image}
                        alt={banner.title || 'Offer'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ))}
                </div>
                {activeBanners.length > 1 && (
                  <div className="flex justify-center gap-1.5">
                    {activeBanners.map((_: any, idx: number) => (
                      <span
                        key={idx}
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-300',
                          idx === activeBannerIdx ? 'w-4 bg-text-primary' : 'w-1.5 bg-border-strong'
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Shop by Category — Clean 4-column Blinkit Grid with subtle stagger */}
            {dbCategories.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-text-primary">
                    {isHindi ? 'श्रेणी चुनें' : 'Shop by category'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="text-xs font-semibold text-accent"
                  >
                    {isHindi ? 'सभी देखें' : 'See all'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {dbCategories.slice(0, 8).map((cat: any, idx: number) => (
                    <motion.button
                      key={cat.id}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2) }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="flex flex-col items-center gap-1.5 group"
                    >
                      <div className="w-full aspect-square rounded-xl bg-bg-sub border border-border-subtle/80 p-1.5 overflow-hidden">
                        <img
                          src={cat.image || FALLBACK_CAT_IMG}
                          alt={cat.name}
                          className="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={(e) => {
                            if (e.currentTarget.src !== FALLBACK_CAT_IMG) {
                              e.currentTarget.src = FALLBACK_CAT_IMG;
                            }
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-text-primary text-center leading-tight line-clamp-2">
                        {cat.name}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </section>
            )}

            {/* Subtle Nearby Connected Shops Filter Strip */}
            {nearbyShops.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-text-primary">
                    {isHindi ? 'पास की दुकानें' : 'Nearby shops'}
                  </h2>
                  {selectedShopId && (
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(null)}
                      className="text-xs font-semibold text-accent"
                    >
                      {isHindi ? 'सभी दिखाएं' : 'Clear'}
                    </button>
                  )}
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar -mx-4 px-4">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelectedShopId(null)}
                    className={cn(
                      'shrink-0 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors',
                      !selectedShopId
                        ? 'bg-accent text-white border-accent'
                        : 'bg-bg-card text-text-secondary border-border-subtle'
                    )}
                  >
                    {isHindi ? 'सभी' : 'All'} ({nearbyShops.length})
                  </motion.button>
                  {nearbyShops.map((shop) => {
                    const isSelected = selectedShopId === shop.id;
                    return (
                      <motion.button
                        key={shop.id}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setSelectedShopId(isSelected ? null : shop.id)}
                        className={cn(
                          'shrink-0 px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors max-w-[180px]',
                          isSelected
                            ? 'bg-accent text-white border-accent'
                            : 'bg-bg-card text-text-primary border-border-subtle'
                        )}
                      >
                        <Store size={12} className="shrink-0 opacity-75" />
                        <span className="truncate">{shop.name}</span>
                        {shop.distanceKm !== null && (
                          <span
                            className={cn(
                              'text-[10px] font-normal shrink-0 flex items-center gap-0.5',
                              isSelected ? 'text-white/80' : 'text-text-muted'
                            )}
                          >
                            <MapPin size={9} />
                            {shop.distanceKm.toFixed(1)}km
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Blinkit-style Horizontal Category Shelves */}
            {!selectedShopId &&
              categoryShelves.map(({ cat, items }: any) => (
                <section key={cat.id} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[15px] font-bold text-text-primary truncate pr-2">
                      {cat.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-xs font-semibold text-accent shrink-0 flex items-center gap-0.5"
                    >
                      {isHindi ? 'सभी' : 'See all'}
                      <ChevronRight size={14} />
                    </button>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar -mx-4 px-4">
                    {items.slice(0, 8).map((item: any) => (
                      <div key={item.id} className="w-[144px] shrink-0">
                        <FoodCard item={item} compact />
                      </div>
                    ))}
                  </div>
                </section>
              ))}

            {/* Complete Product Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-text-primary">
                  {selectedShopId
                    ? nearbyShops.find((s) => s.id === selectedShopId)?.name ||
                      (isHindi ? 'दुकान का सामान' : 'Shop items')
                    : isHindi
                    ? 'आपके पास उपलब्ध'
                    : 'Available near you'}
                </h2>
                <span className="text-[11px] font-medium text-text-muted">
                  {nearbyItems.length} {isHindi ? 'आइटम' : 'items'}
                </span>
              </div>

              {nearbyItems.length === 0 ? (
                <div className="bg-bg-sub rounded-2xl p-8 text-center border border-border-subtle">
                  <Store size={28} className="text-text-muted mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-semibold text-text-primary">
                    {isHindi
                      ? 'अभी पास में कोई सामान उपलब्ध नहीं है'
                      : 'No items available nearby right now'}
                  </p>
                  {selectedShopId && (
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(null)}
                      className="mt-3 px-4 py-1.5 bg-accent text-white rounded-lg text-xs font-bold"
                    >
                      {isHindi ? 'सभी दुकानें देखें' : 'Show all shops'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {nearbyItems.map((item: any) => (
                    <FoodCard key={item.id} item={item} />
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="category-view"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="space-y-4"
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="p-2 rounded-xl bg-bg-sub border border-border-subtle text-text-primary active:scale-95 transition-transform"
              >
                <ChevronLeft size={18} />
              </button>
              <h2 className="text-base font-bold text-text-primary truncate">
                {activeCategory?.name || (isHindi ? 'सामान' : 'Items')}
              </h2>
            </div>

            {categoryItems.length === 0 ? (
              <div className="bg-bg-sub rounded-2xl p-8 text-center border border-border-subtle">
                <p className="text-sm font-medium text-text-secondary">
                  {isHindi
                    ? 'इस श्रेणी में अभी सामान नहीं है'
                    : 'No items in this category yet'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {categoryItems.map((item: any, idx: number) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.2) }}
                  >
                    <FoodCard item={item} horizontal />
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Home;
