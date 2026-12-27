import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, Store, Truck, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import FoodCard from '../components/FoodCard';
import CartBar from '../components/CartBar';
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
    orders,
    language,
    loading,
  } = useAppContext();

  const isHindi = language === 'hindi';
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);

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

  const activeOrder = useMemo(
    () =>
      (orders || []).find(
        (o: any) => o.status !== 'delivered' && o.status !== 'cancelled' && o.status !== 'declined'
      ),
    [orders]
  );

  const activeBanners = useMemo(
    () => (dbBanners || []).filter((b: any) => b.active && b.type !== 'video' && b.image),
    [dbBanners]
  );

  const categoryItems = useMemo(() => {
    if (!selectedCategory) return nearbyItems;
    return nearbyItems.filter((item: any) => item.categoryId === selectedCategory);
  }, [nearbyItems, selectedCategory]);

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
    <div className="pb-36 min-h-screen relative bg-bg-card max-w-md mx-auto px-4 pt-3 space-y-6">
      <AnimatePresence mode="wait">
        {!selectedCategory ? (
          <motion.div
            key="home-main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            {/* Compact Active Order Strip */}
            {activeOrder && (
              <button
                type="button"
                onClick={() => navigate(`/orders/${activeOrder.id}`)}
                className="w-full text-left bg-bg-card border border-accent/30 rounded-2xl p-3.5 shadow-soft flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <Truck size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary truncate">
                      {isHindi ? 'ऑर्डर जारी है' : 'Active Order'}
                      {activeOrder.shopName ? ` • ${activeOrder.shopName}` : ''}
                    </p>
                    <p className="text-[11px] text-text-secondary capitalize truncate">
                      {activeOrder.status.replace(/-/g, ' ')}
                      {activeOrder.otp ? ` • OTP: ${activeOrder.otp}` : ''}
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-text-muted shrink-0" />
              </button>
            )}

            {/* Real Admin Banner Carousel (no cartoon placeholder block) */}
            {activeBanners.length > 0 && (
              <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-4 px-4 snap-x snap-mandatory">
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
            )}

            {/* Shop by Category — Clean 4-column Blinkit Grid */}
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
                  {dbCategories.slice(0, 8).map((cat: any) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="flex flex-col items-center gap-1.5 group"
                    >
                      <div className="w-full aspect-square rounded-xl bg-bg-sub border border-border-subtle/80 p-1.5 overflow-hidden group-active:scale-95 transition-transform">
                        <img
                          src={cat.image || FALLBACK_CAT_IMG}
                          alt={cat.name}
                          className="w-full h-full object-contain rounded-lg"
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
                    </button>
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
                  <button
                    type="button"
                    onClick={() => setSelectedShopId(null)}
                    className={cn(
                      'shrink-0 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors',
                      !selectedShopId
                        ? 'bg-accent text-white border-accent'
                        : 'bg-bg-card text-text-secondary border-border-subtle'
                    )}
                  >
                    {isHindi ? 'सभी' : 'All'} ({nearbyShops.length})
                  </button>
                  {nearbyShops.map((shop) => {
                    const isSelected = selectedShopId === shop.id;
                    return (
                      <button
                        key={shop.id}
                        type="button"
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
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Clean Product Grid */}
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
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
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
                {categoryItems.map((item: any) => (
                  <FoodCard key={item.id} item={item} horizontal />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <CartBar />
    </div>
  );
};

export default Home;
