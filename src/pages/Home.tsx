import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, Search, Store, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import FoodCard from '../components/FoodCard';
import { cn } from '../lib/utils';
import { filterItemsByNearbyShops, getNearbyShops } from '../lib/shops';
import { getCardImageUrl, getZoomImageUrl, normalizeImageUrl } from '../lib/imageQuality';
import { useBackHandler } from '../lib/backHandler';

const FALLBACK_CAT_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none"><rect width="160" height="160" rx="20" fill="#F3F4F6"/><rect x="42" y="48" width="76" height="64" rx="12" fill="#E5E7EB"/><path d="M56 66C56 54 66 44 80 44C94 44 104 54 104 66" stroke="#9CA3AF" stroke-width="7" stroke-linecap="round"/></svg>'
  );

const Home: React.FC = () => {
  const navigate = useNavigate();
  const {
    categories: dbCategories,
    foodItems: dbFoodItems,
    shops: dbShops,
    banners: dbBanners,
    orders: dbOrders,
    userLocation,
    language,
    loading,
  } = useAppContext();

  const isHindi = language === 'hindi';
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<'all' | 'offers' | 'under99' | 'bestsellers'>('all');
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const bannerScrollRef = useRef<HTMLDivElement>(null);

  useBackHandler(Boolean(selectedCategory), () => {
    setSelectedCategory(null);
    setSelectedSubCategory(null);
    return true;
  });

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

  const categorySubCats = useMemo(() => {
    const subs = activeCategory?.subCategories;
    return Array.isArray(subs) ? subs.filter((s: any) => s?.name) : [];
  }, [activeCategory]);

  const categoryItems = useMemo(() => {
    if (!selectedCategory) return nearbyItems;
    return nearbyItems.filter((item: any) => {
      if (item.categoryId !== selectedCategory) return false;
      if (selectedSubCategory && item.subCategoryId !== selectedSubCategory) return false;
      return true;
    });
  }, [nearbyItems, selectedCategory, selectedSubCategory]);

  // Buy Again items extracted from customer's recent orders
  const buyAgainItems = useMemo(() => {
    if (!dbOrders?.length || !nearbyItems.length) return [];
    const seen = new Set<string>();
    const result: any[] = [];
    for (const order of dbOrders) {
      for (const orderedItem of order.items || []) {
        if (seen.has(orderedItem.id)) continue;
        const liveItem = nearbyItems.find(
          (i: any) => i.id === orderedItem.id && i.stock !== 0 && i.available !== false
        );
        if (liveItem) {
          seen.add(orderedItem.id);
          result.push(liveItem);
        }
        if (result.length >= 8) return result;
      }
    }
    return result;
  }, [dbOrders, nearbyItems]);

  const filteredNearItems = useMemo(() => {
    const base = nearbyItems.filter((item: any) => item.stock !== 0);
    if (quickFilter === 'offers') {
      return base.filter((item: any) => (item.discountPercentage || 0) > 0);
    }
    if (quickFilter === 'under99') {
      return base.filter((item: any) => Number(item.price) <= 99);
    }
    if (quickFilter === 'bestsellers') {
      const best = base.filter((item: any) => item.isBestSeller || item.isFeatured);
      return best.length > 0 ? best : base;
    }
    return base;
  }, [nearbyItems, quickFilter]);

  // Group horizontal Blinkit-style shelves by category (only non-empty categories)
  const categoryShelves = useMemo(() => {
    return (dbCategories || [])
      .map((cat: any) => ({
        cat,
        items: nearbyItems.filter((item: any) => item.categoryId === cat.id && item.stock !== 0),
      }))
      .filter((shelf: any) => shelf.items.length > 0)
      .slice(0, 6);
  }, [dbCategories, nearbyItems]);

  const openCategory = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedSubCategory(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBannerScroll = () => {
    const el = bannerScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeBannerIdx) setActiveBannerIdx(idx);
  };

  if (loading) {
    return (
      <div className="pb-32 min-h-screen bg-white max-w-md mx-auto p-4 space-y-5">
        <div className="h-36 rounded-2xl bg-bg-sub animate-pulse" />
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-bg-sub animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-52 rounded-2xl bg-bg-sub animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="pb-44 min-h-screen relative bg-white max-w-md mx-auto overflow-x-clip">
      <AnimatePresence mode="wait">
        {!selectedCategory ? (
          <motion.div
            key="home-main"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="px-4 pt-3 space-y-6"
          >
            {/* First-Screen Ultra-Sharp Hero Banner — shown ONLY when Admin uploads active banner(s); text renders inside the banner itself */}
            {activeBanners.length > 0 && (
              <div className="space-y-2">
                <div
                  ref={bannerScrollRef}
                  onScroll={handleBannerScroll}
                  className="flex gap-3 overflow-x-auto hide-scrollbar -mx-4 px-4 snap-x snap-mandatory scroll-smooth"
                >
                  {activeBanners.map((banner: any) => {
                    const rawLink = typeof banner.link === 'string' ? banner.link.trim() : '';
                    const isInternal = rawLink.startsWith('/');
                    const isExternal = /^https?:\/\//i.test(rawLink);
                    const showOverlayText =
                      banner.type !== 'gif' && Boolean(banner.title || banner.subtitle);
                    const bannerImg =
                      getZoomImageUrl(normalizeImageUrl(banner.image)) || banner.image;
                    const cardClass = cn(
                      'relative block shrink-0 w-full snap-center rounded-2xl overflow-hidden border border-[#EAECEF] shadow-sm aspect-[16/8] bg-[#111827]',
                      (isInternal || isExternal) &&
                        'cursor-pointer active:scale-[0.99] transition-transform'
                    );
                    const inner = (
                      <>
                        <img
                          src={bannerImg}
                          alt={banner.title || 'Featured Offer'}
                          decoding="async"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const raw = normalizeImageUrl(banner.image);
                            if (raw && e.currentTarget.src !== raw) {
                              e.currentTarget.src = raw;
                            } else if (e.currentTarget.src !== FALLBACK_CAT_IMG) {
                              e.currentTarget.src = FALLBACK_CAT_IMG;
                            }
                          }}
                        />
                        {showOverlayText && (
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10 flex flex-col justify-end p-4 text-left">
                            {banner.title && (
                              <h2 className="text-white text-xl font-extrabold leading-tight tracking-tight drop-shadow-sm line-clamp-2 max-w-[90%]">
                                {banner.title}
                              </h2>
                            )}
                            {banner.subtitle && (
                              <p className="text-white/90 text-xs font-medium mt-1 drop-shadow-sm line-clamp-2 max-w-[90%]">
                                {banner.subtitle}
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    );
                    if (isExternal) {
                      return (
                        <a
                          key={banner.id}
                          href={rawLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cardClass}
                        >
                          {inner}
                        </a>
                      );
                    }
                    return (
                      <div
                        key={banner.id}
                        role={isInternal ? 'button' : undefined}
                        tabIndex={isInternal ? 0 : undefined}
                        onClick={isInternal ? () => navigate(rawLink) : undefined}
                        onKeyDown={
                          isInternal
                            ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  navigate(rawLink);
                                }
                              }
                            : undefined
                        }
                        className={cardClass}
                      >
                        {inner}
                      </div>
                    );
                  })}
                </div>
                {activeBanners.length > 1 && (
                  <div className="flex justify-center gap-1.5">
                    {activeBanners.map((_: any, idx: number) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Go to banner ${idx + 1}`}
                        onClick={() => {
                          const el = bannerScrollRef.current;
                          if (!el) return;
                          el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
                          setActiveBannerIdx(idx);
                        }}
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-300',
                          idx === activeBannerIdx ? 'w-4 bg-[#1F1F1F]' : 'w-1.5 bg-[#D1D5DB]'
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Blinkit-style 4-Column Category Tile Grid */}
            {dbCategories.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[17px] font-extrabold text-[#1F1F1F] tracking-tight">
                    {isHindi ? 'श्रेणी के अनुसार खरीदें' : 'Shop by category'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="text-xs font-bold text-[#0C831F]"
                  >
                    {isHindi ? 'सभी देखें' : 'see all'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
                  {dbCategories.slice(0, 12).map((cat: any, idx: number) => {
                    const catImg = getCardImageUrl(normalizeImageUrl(cat.image)) || FALLBACK_CAT_IMG;
                    return (
                      <motion.button
                        key={cat.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.2) }}
                        whileTap={{ scale: 0.93 }}
                        onClick={() => openCategory(cat.id)}
                        className="flex flex-col items-center gap-1.5 group"
                      >
                        <div className="w-full aspect-square rounded-2xl bg-[#EEF4F8] p-2 overflow-hidden flex items-center justify-center shadow-[0_1px_2px_rgba(0,0,0,0.03)] group-hover:shadow-sm transition-shadow">
                          <img
                            src={catImg}
                            alt={cat.name}
                            className="w-full h-full object-contain rounded-xl transition-transform duration-200 group-hover:scale-105"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={(e) => {
                              const raw = normalizeImageUrl(cat.image);
                              if (raw && e.currentTarget.src !== raw) {
                                e.currentTarget.src = raw;
                              } else if (e.currentTarget.src !== FALLBACK_CAT_IMG) {
                                e.currentTarget.src = FALLBACK_CAT_IMG;
                              }
                            }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[#1F1F1F] text-center leading-tight line-clamp-2 min-h-[2.4em]">
                          {cat.name}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Connected Nearby Shops Filter Strip */}
            {nearbyShops.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-[#1F1F1F]">
                    {isHindi ? 'पास की दुकानें' : 'Nearby shops'}
                  </h2>
                  {selectedShopId && (
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(null)}
                      className="text-xs font-bold text-[#0C831F]"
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
                      'shrink-0 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors',
                      !selectedShopId
                        ? 'bg-[#0C831F] text-white border-[#0C831F]'
                        : 'bg-white text-[#4B5563] border-[#E5E7EB]'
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
                          'shrink-0 px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors max-w-[180px]',
                          isSelected
                            ? 'bg-[#0C831F] text-white border-[#0C831F]'
                            : 'bg-white text-[#1F1F1F] border-[#E5E7EB]'
                        )}
                      >
                        <Store size={12} className="shrink-0 opacity-75" />
                        <span className="truncate">{shop.name}</span>
                        {shop.distanceKm !== null && (
                          <span
                            className={cn(
                              'text-[10px] font-medium shrink-0 flex items-center gap-0.5 tabular-nums',
                              isSelected ? 'text-white/85' : 'text-[#6B7280]'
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
                <section key={cat.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[16px] font-extrabold text-[#1F1F1F] truncate pr-2">
                      {cat.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => openCategory(cat.id)}
                      className="text-xs font-bold text-[#0C831F] shrink-0 flex items-center gap-0.5"
                    >
                      {isHindi ? 'सभी' : 'see all'}
                      <ChevronRight size={14} strokeWidth={2.5} />
                    </button>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar -mx-4 px-4 items-stretch">
                    {items.slice(0, 8).map((item: any) => (
                      <div key={item.id} className="w-[152px] shrink-0">
                        <FoodCard item={item} compact />
                      </div>
                    ))}
                  </div>
                </section>
              ))}

            {/* Buy Again Shelf for Returning Customers */}
            {!selectedShopId && buyAgainItems.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-extrabold text-[#1F1F1F]">
                    {isHindi ? 'फिर से खरीदें' : 'Buy again'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/orders')}
                    className="text-xs font-bold text-[#0C831F] flex items-center gap-0.5"
                  >
                    {isHindi ? 'ऑर्डर देखें' : 'past orders'}
                    <ChevronRight size={14} strokeWidth={2.5} />
                  </button>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar -mx-4 px-4 items-stretch">
                  {buyAgainItems.map((item: any) => (
                    <div key={`buy-again-${item.id}`} className="w-[152px] shrink-0">
                      <FoodCard item={item} compact />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Complete Product Grid with Quick Filter Strip */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold text-[#1F1F1F]">
                  {selectedShopId
                    ? nearbyShops.find((s) => s.id === selectedShopId)?.name ||
                      (isHindi ? 'दुकान का सामान' : 'Shop items')
                    : isHindi
                    ? 'आपके पास उपलब्ध'
                    : 'Available near you'}
                </h2>
                <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                  {filteredNearItems.length} {isHindi ? 'आइटम' : 'items'}
                </span>
              </div>

              {nearbyItems.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                  {(
                    [
                      { id: 'all', label: isHindi ? 'सभी' : 'All' },
                      { id: 'bestsellers', label: isHindi ? 'बेस्टसेलर' : 'Top Picks' },
                      { id: 'offers', label: isHindi ? 'ऑफर्स %' : 'Deals %' },
                      { id: 'under99', label: isHindi ? '₹99 से कम' : 'Under ₹99' },
                    ] as const
                  ).map((tab) => {
                    const active = quickFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setQuickFilter(tab.id)}
                        className={cn(
                          'relative px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors',
                          active ? 'text-white' : 'text-[#4B5563] bg-[#F3F4F6] hover:bg-[#E5E7EB]'
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="home-quick-filter-bg"
                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            className="absolute inset-0 bg-[#131313] rounded-xl -z-0"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredNearItems.length === 0 ? (
                <div className="bg-[#F7F9FB] rounded-2xl p-8 text-center border border-[#EAECEF]">
                  <Store size={28} className="text-[#9CA3AF] mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#1F1F1F]">
                    {isHindi
                      ? 'अभी पास में कोई सामान उपलब्ध नहीं है'
                      : 'No items match this filter right now'}
                  </p>
                  {(selectedShopId || quickFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedShopId(null);
                        setQuickFilter('all');
                      }}
                      className="mt-3 px-4 py-2 bg-[#0C831F] text-white rounded-xl text-xs font-bold"
                    >
                      {isHindi ? 'सभी आइटम देखें' : 'Show all items'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  {filteredNearItems.map((item: any, idx: number) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: Math.min(idx * 0.015, 0.15) }}
                    >
                      <FoodCard item={item} />
                    </motion.div>
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        ) : (
          /* Blinkit Two-Pane Category Browser (Left vertical rail + Right 2-column grid) */
          <motion.div
            key="category-view"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="flex flex-col min-h-[calc(100dvh-110px)]"
          >
            {/* Sticky Category Title Bar */}
            <div className="sticky top-0 z-20 bg-white border-b border-[#EAECEF] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(null);
                    setSelectedSubCategory(null);
                  }}
                  aria-label="Back to home"
                  className="p-2 rounded-xl bg-[#F3F4F6] text-[#1F1F1F] active:scale-95 transition-transform shrink-0"
                >
                  <ChevronLeft size={18} strokeWidth={2.5} />
                </button>
                <h2 className="text-[15px] font-extrabold text-[#1F1F1F] truncate">
                  {activeCategory?.name || (isHindi ? 'सामान' : 'Items')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/search')}
                aria-label="Search products"
                className="p-2 rounded-xl text-[#1F1F1F] hover:bg-[#F3F4F6] shrink-0"
              >
                <Search size={18} strokeWidth={2.2} />
              </button>
            </div>

            {/* Split Pane: Left Sub-Category Rail (only when category has sub-categories) + Right 2-Column Product Grid */}
            <div className="flex flex-1 min-h-0">
              {categorySubCats.length > 0 && (
                <aside className="w-[84px] shrink-0 bg-[#F7F9FB] border-r border-[#EAECEF] overflow-y-auto hide-scrollbar py-2">
                  {/* "All" item in selected category */}
                  <button
                    type="button"
                    onClick={() => setSelectedSubCategory(null)}
                    className={cn(
                      'w-full px-1.5 py-2.5 flex flex-col items-center gap-1 relative transition-colors',
                      !selectedSubCategory ? 'bg-white' : 'hover:bg-white/60'
                    )}
                  >
                    {!selectedSubCategory && (
                      <span className="absolute right-0 top-2 bottom-2 w-[3.5px] rounded-l-full bg-[#0C831F]" />
                    )}
                    <div
                      className={cn(
                        'w-12 h-12 rounded-xl p-1 flex items-center justify-center overflow-hidden transition-all',
                        !selectedSubCategory ? 'bg-[#E9F7EC] ring-1 ring-[#0C831F]/30' : 'bg-[#EEF2F6]'
                      )}
                    >
                      <img
                        src={getCardImageUrl(normalizeImageUrl(activeCategory?.image)) || FALLBACK_CAT_IMG}
                        alt="All"
                        className="w-full h-full object-contain rounded-lg"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (e.currentTarget.src !== FALLBACK_CAT_IMG) e.currentTarget.src = FALLBACK_CAT_IMG;
                        }}
                      />
                    </div>
                    <span
                      className={cn(
                        'text-[10.5px] leading-tight text-center line-clamp-2',
                        !selectedSubCategory ? 'font-extrabold text-[#1F1F1F]' : 'font-medium text-[#4B5563]'
                      )}
                    >
                      {isHindi ? 'सभी' : 'All'}
                    </span>
                  </button>

                  {/* Sub-Categories */}
                  {categorySubCats.map((sub: any) => {
                    const active = selectedSubCategory === sub.id;
                    const subImg = getCardImageUrl(normalizeImageUrl(sub.image || activeCategory?.image)) || FALLBACK_CAT_IMG;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSubCategory(sub.id)}
                        className={cn(
                          'w-full px-1.5 py-2.5 flex flex-col items-center gap-1 relative transition-colors',
                          active ? 'bg-white' : 'hover:bg-white/60'
                        )}
                      >
                        {active && (
                          <span className="absolute right-0 top-2 bottom-2 w-[3.5px] rounded-l-full bg-[#0C831F]" />
                        )}
                        <div
                          className={cn(
                            'w-12 h-12 rounded-xl p-1 flex items-center justify-center overflow-hidden transition-all',
                            active ? 'bg-[#E9F7EC] ring-1 ring-[#0C831F]/30' : 'bg-[#EEF2F6]'
                          )}
                        >
                          <img
                            src={subImg}
                            alt={sub.name}
                            className="w-full h-full object-contain rounded-lg"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              if (e.currentTarget.src !== FALLBACK_CAT_IMG) e.currentTarget.src = FALLBACK_CAT_IMG;
                            }}
                          />
                        </div>
                        <span
                          className={cn(
                            'text-[10.5px] leading-tight text-center line-clamp-2',
                            active ? 'font-extrabold text-[#1F1F1F]' : 'font-medium text-[#4B5563]'
                          )}
                        >
                          {sub.name}
                        </span>
                      </button>
                    );
                  })}
                </aside>
              )}

              {/* Right 2-Column Product Grid */}
              <div className="flex-1 min-w-0 p-2.5 bg-white">
                {categoryItems.length === 0 ? (
                  <div className="bg-[#F7F9FB] rounded-2xl p-6 text-center border border-[#EAECEF] mt-2">
                    <p className="text-sm font-semibold text-[#4B5563]">
                      {isHindi
                        ? 'इस श्रेणी में अभी सामान नहीं है'
                        : 'No items in this category yet'}
                    </p>
                    {selectedSubCategory && (
                      <button
                        type="button"
                        onClick={() => setSelectedSubCategory(null)}
                        className="mt-3 px-3 py-1.5 bg-[#0C831F] text-white rounded-lg text-xs font-bold"
                      >
                        {isHindi ? 'सभी दिखाएं' : 'View all in category'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 items-stretch">
                    {categoryItems.map((item: any, idx: number) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, delay: Math.min(idx * 0.02, 0.14) }}
                      >
                        <FoodCard item={item} compact />
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Home;
