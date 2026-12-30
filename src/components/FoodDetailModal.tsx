import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Star,
  Store,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { FoodItem, FoodVariant } from '../types';
import { useAppContext } from '../context/AppContext';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl, getZoomImageUrl } from '../lib/imageQuality';
import { LocationPickerModal } from './maps/LocationPickerModal';

interface FoodDetailModalProps {
  item: FoodItem | null;
  isOpen: boolean;
  onClose: () => void;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=90';

interface LightboxProps {
  images: string[];
  initialIndex: number;
  productName: string;
  onClose: (finalIndex: number) => void;
}

const ImageZoomLightbox: React.FC<LightboxProps> = ({
  images,
  initialIndex,
  productName,
  onClose,
}) => {
  const [idx, setIdx] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [useRawFallback, setUseRawFallback] = useState<Record<number, boolean>>({});

  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const clampOffset = useCallback((x: number, y: number, targetScale: number) => {
    if (targetScale <= 1) return { x: 0, y: 0 };
    const maxX = ((targetScale - 1) * window.innerWidth) / 2;
    const maxY = ((targetScale - 1) * window.innerHeight) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const applyScale = useCallback(
    (next: number) => {
      const clamped = Math.max(1, Math.min(4, Number(next.toFixed(2))));
      setScale(clamped);
      setOffset((prev) => clampOffset(prev.x, prev.y, clamped));
    },
    [clampOffset]
  );

  const goTo = useCallback(
    (nextIdx: number) => {
      const total = images.length;
      if (total <= 1) return;
      const wrapped = (nextIdx + total) % total;
      setIdx(wrapped);
      resetZoom();
    },
    [images.length, resetZoom]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(idx);
      if (e.key === 'ArrowRight') goTo(idx + 1);
      if (e.key === 'ArrowLeft') goTo(idx - 1);
      if (e.key === '+' || e.key === '=') applyScale(scale + 0.5);
      if (e.key === '-') applyScale(scale - 0.5);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [idx, scale, onClose, goTo, applyScale]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), scale };
      dragStartRef.current = null;
      swipeStartXRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const now = Date.now();
      if (now - lastTapRef.current < 260) {
        if (scale > 1.1) {
          resetZoom();
        } else {
          const cx = window.innerWidth / 2 - touch.clientX;
          const cy = window.innerHeight / 2 - touch.clientY;
          setScale(2.5);
          setOffset(clampOffset(cx * 0.9, cy * 0.9, 2.5));
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1.02) {
        dragStartRef.current = { x: touch.clientX, y: touch.clientY, ox: offset.x, oy: offset.y };
      } else {
        swipeStartXRef.current = touch.clientX;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(pinchStartRef.current.dist, 1);
      applyScale(pinchStartRef.current.scale * ratio);
      return;
    }

    if (e.touches.length === 1 && dragStartRef.current && scale > 1.02) {
      const touch = e.touches[0];
      const nx = dragStartRef.current.ox + (touch.clientX - dragStartRef.current.x);
      const ny = dragStartRef.current.oy + (touch.clientY - dragStartRef.current.y);
      setOffset(clampOffset(nx, ny, scale));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    pinchStartRef.current = null;
    dragStartRef.current = null;

    if (swipeStartXRef.current !== null && scale <= 1.02 && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
      if (Math.abs(dx) > 60) {
        goTo(dx < 0 ? idx + 1 : idx - 1);
      }
    }
    swipeStartXRef.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1.02) return;
    e.preventDefault();
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragStartRef.current || scale <= 1.02) return;
    const nx = dragStartRef.current.ox + (e.clientX - dragStartRef.current.x);
    const ny = dragStartRef.current.oy + (e.clientY - dragStartRef.current.y);
    setOffset(clampOffset(nx, ny, scale));
  };

  const handleMouseUp = () => {
    dragStartRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (scale > 1.1) {
      resetZoom();
    } else {
      const cx = window.innerWidth / 2 - e.clientX;
      const cy = window.innerHeight / 2 - e.clientY;
      setScale(2.5);
      setOffset(clampOffset(cx * 0.9, cy * 0.9, 2.5));
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    applyScale(scale + (e.deltaY < 0 ? 0.35 : -0.35));
  };

  const rawImg = images[idx] || FALLBACK_IMG;
  const activeSrc = useRawFallback[idx] ? rawImg : getZoomImageUrl(rawImg) || rawImg;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-[900] bg-white flex flex-col select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white z-20 shrink-0">
        <div className="min-w-0 pr-3">
          <p className="text-sm font-semibold text-gray-900 truncate">{productName}</p>
          <p className="text-[11px] text-gray-500">
            {scale > 1.05 ? `${scale.toFixed(1)}× zoom · Drag to pan` : 'Pinch or double-tap to zoom'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onClose(idx)}
          aria-label="Close zoom viewer"
          className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-800 active:scale-90 transition-transform shrink-0"
        >
          <X size={18} />
        </button>
      </div>

      <div
        className={cn(
          'flex-1 relative overflow-hidden flex items-center justify-center bg-white touch-none',
          scale > 1.02 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
        )}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
      >
        <img
          src={activeSrc}
          alt={productName}
          draggable={false}
          decoding="async"
          fetchPriority="high"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!useRawFallback[idx] && rawImg !== activeSrc) {
              setUseRawFallback((prev) => ({ ...prev, [idx]: true }));
            } else if (e.currentTarget.src !== FALLBACK_IMG) {
              e.currentTarget.src = FALLBACK_IMG;
            }
          }}
          className="max-w-full max-h-full w-full h-full object-contain p-4 will-change-transform"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: dragStartRef.current || pinchStartRef.current ? 'none' : 'transform 0.2s ease-out',
          }}
        />

        {images.length > 1 && scale <= 1.02 && (
          <>
            <button
              type="button"
              onClick={() => goTo(idx - 1)}
              aria-label="Previous image"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => goTo(idx + 1)}
              aria-label="Next image"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      <div className="px-4 py-3 border-t border-gray-100 bg-white flex flex-col items-center gap-3 z-20 shrink-0">
        <div className="flex items-center gap-2 bg-gray-100 rounded-full p-1">
          <button
            type="button"
            onClick={() => applyScale(scale - 0.5)}
            disabled={scale <= 1}
            aria-label="Zoom out"
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-800 disabled:opacity-35 active:bg-white transition-colors"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-xs font-bold text-gray-900 min-w-[44px] text-center tabular-nums">
            {scale.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => applyScale(scale + 0.5)}
            disabled={scale >= 4}
            aria-label="Zoom in"
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-800 disabled:opacity-35 active:bg-white transition-colors"
          >
            <ZoomIn size={16} />
          </button>
          {scale > 1.05 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-600 border-l border-gray-200 active:bg-white transition-colors"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto max-w-full pb-0.5 hide-scrollbar">
            {images.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setIdx(i);
                  resetZoom();
                }}
                className={cn(
                  'w-12 h-12 rounded-xl overflow-hidden border-2 p-1 bg-white shrink-0 transition-all',
                  idx === i ? 'border-[#0C831F] shadow-sm' : 'border-gray-200 opacity-60'
                )}
              >
                <img
                  src={getCardImageUrl(img) || img}
                  alt=""
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>,
    document.body
  );
};

interface MiniProductCardProps {
  product: FoodItem;
  etaLabel: string;
  isHindi: boolean;
  cart: any[];
  onSelect: (item: FoodItem) => void;
  onAdd: (item: FoodItem, variant?: FoodVariant) => void;
  onUpdateQty: (cartItemId: string, delta: number) => void;
}

/** Blinkit 3-column recommendation card matching user reference screenshots */
const BlinkitMiniCard: React.FC<MiniProductCardProps> = ({
  product,
  etaLabel,
  isHindi,
  cart,
  onSelect,
  onAdd,
  onUpdateQty,
}) => {
  const [rawFallback, setRawFallback] = useState(false);
  const defaultVariant = product.variants?.[0];
  const optionCount = product.variants?.length || 0;
  const cartMatches = (cart || []).filter((c: any) => c.id === product.id);
  const totalQty = cartMatches.reduce((sum: number, c: any) => sum + c.quantity, 0);
  const primaryCartId = cartMatches[0]
    ? `${cartMatches[0].id}-${cartMatches[0].selectedVariant?.id || 'default'}`
    : `${product.id}-${defaultVariant?.id || 'default'}`;

  const price = defaultVariant ? defaultVariant.price : product.price;
  const mrp =
    defaultVariant?.mrp && defaultVariant.mrp > price
      ? defaultVariant.mrp
      : product.discountPercentage && product.discountPercentage > 0
      ? Math.round(price / (1 - product.discountPercentage / 100))
      : null;
  const discountPct =
    defaultVariant?.discountPercentage ||
    (mrp && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : product.discountPercentage || 0);

  const rawImg = product.image || FALLBACK_IMG;
  const imgSrc = rawFallback ? rawImg : getCardImageUrl(rawImg) || rawImg;

  return (
    <div onClick={() => onSelect(product)} className="flex flex-col cursor-pointer group min-w-0">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F7F7F5] border border-gray-100">
        <img
          src={imgSrc}
          alt={product.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!rawFallback && rawImg !== imgSrc) {
              setRawFallback(true);
            } else if (e.currentTarget.src !== FALLBACK_IMG) {
              e.currentTarget.src = FALLBACK_IMG;
            }
          }}
          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
        />

        <div
          className="absolute bottom-1.5 right-1.5 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {totalQty > 0 ? (
            <div className="flex items-center bg-[#0C831F] text-white rounded-lg h-7 shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => onUpdateQty(primaryCartId, -1)}
                aria-label="Remove one"
                className="w-6 h-full flex items-center justify-center active:bg-black/15"
              >
                <Minus size={11} strokeWidth={3} />
              </button>
              <span className="min-w-[16px] text-center text-[11px] font-bold tabular-nums">
                {totalQty}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(primaryCartId, 1)}
                aria-label="Add one"
                className="w-6 h-full flex items-center justify-center active:bg-black/15"
              >
                <Plus size={11} strokeWidth={3} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(product, defaultVariant)}
              className={cn(
                'bg-white text-[#0C831F] border border-[#0C831F] rounded-lg shadow-sm flex flex-col items-center justify-center active:scale-95 transition-transform px-2.5 leading-tight',
                optionCount > 1 ? 'py-0.5 min-w-[58px]' : 'h-7 min-w-[54px]'
              )}
            >
              <span className="text-[11px] font-extrabold tracking-wide">
                {isHindi ? 'जोड़ें' : 'ADD'}
              </span>
              {optionCount > 1 && (
                <span className="text-[8px] font-medium text-gray-500 -mt-0.5 whitespace-nowrap">
                  {optionCount} {isHindi ? 'ऑप्शन' : 'options'}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-0.5 min-w-0">
        <span className="self-start text-[10px] font-semibold text-gray-700 bg-gray-100 rounded px-1.5 py-0.5 leading-none">
          {defaultVariant?.name || product.unit || '1 pc'}
        </span>
        <p className="text-[12px] font-semibold text-gray-900 leading-snug line-clamp-2 min-h-[32px] mt-0.5">
          {product.name}
        </p>
        <div className="flex items-center gap-1 text-[9px] font-semibold text-gray-600 uppercase tracking-wide mt-0.5">
          <Clock size={9} className="text-gray-500 shrink-0" />
          <span className="truncate">{etaLabel}</span>
        </div>
        {discountPct > 0 && (
          <span className="text-[10px] font-bold text-[#2563EB] leading-none mt-0.5">
            {discountPct}% OFF
          </span>
        )}
        <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
          <span className="text-[12px] font-bold text-gray-900">₹{price}</span>
          {mrp && mrp > price && (
            <span className="text-[10px] text-gray-400 line-through">MRP ₹{mrp}</span>
          )}
        </div>
      </div>
    </div>
  );
};

interface SeeAllStripProps {
  items: FoodItem[];
  label: string;
  onClick: () => void;
}

const SeeAllStrip: React.FC<SeeAllStripProps> = ({ items, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full mt-3 py-2.5 px-3 bg-[#F3F6F9] hover:bg-[#E9EEF4] rounded-xl flex items-center justify-center gap-2.5 transition-colors active:scale-[0.99]"
  >
    <div className="flex items-center -space-x-2">
      {items.slice(0, 3).map((it) => (
        <img
          key={it.id}
          src={getCardImageUrl(it.image) || FALLBACK_IMG}
          alt=""
          className="w-7 h-7 rounded-full object-cover border-2 border-white bg-white"
          referrerPolicy="no-referrer"
        />
      ))}
    </div>
    <span className="text-[13px] font-bold text-gray-800">{label}</span>
    <ChevronRight size={15} className="text-gray-700" />
  </button>
);

const FoodDetailModal: React.FC<FoodDetailModalProps> = ({ item, isOpen, onClose }) => {
  const navigate = useNavigate();
  const {
    addToCart,
    updateCartItemQuantity,
    cart,
    reviews,
    foodItems,
    shops,
    categories,
    shopSettings,
    profile,
    updateProfile,
    updateUserLocation,
    language,
    isFavorite,
    toggleFavorite,
  } = useAppContext();

  const isHindi = language === 'hindi';
  const [activeItem, setActiveItem] = useState<FoodItem | null>(item);
  const [selectedVariant, setSelectedVariant] = useState<FoodVariant | undefined>(
    item?.variants?.[0]
  );
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [rawMainFallback, setRawMainFallback] = useState<Record<number, boolean>>({});
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const swipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (item && isOpen) {
      setActiveItem(item);
      setSelectedVariant(item.variants?.[0]);
      setSelectedImageIdx(0);
      setIsLightboxOpen(false);
      setShowMoreDetails(false);
      setRawMainFallback({});
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    }
  }, [item, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const alsoBoughtItems = useMemo(() => {
    if (!activeItem) return [];
    const available = (foodItems || []).filter(
      (f: FoodItem) => f.id !== activeItem.id && f.stock !== 0 && f.available !== false
    );
    const sameCat = available.filter((f: FoodItem) => f.categoryId === activeItem.categoryId);
    const others = available.filter((f: FoodItem) => f.categoryId !== activeItem.categoryId);
    return [...sameCat.slice(0, 3), ...others].slice(0, 6);
  }, [foodItems, activeItem]);

  const topCategoryItems = useMemo(() => {
    if (!activeItem) return [];
    const usedIds = new Set(alsoBoughtItems.map((i) => i.id));
    const sameCat = (foodItems || []).filter(
      (f: FoodItem) =>
        f.id !== activeItem.id &&
        f.categoryId === activeItem.categoryId &&
        f.stock !== 0 &&
        f.available !== false
    );
    const rest = sameCat.filter((f: FoodItem) => !usedIds.has(f.id));
    return (rest.length >= 3 ? rest : sameCat).slice(0, 6);
  }, [foodItems, activeItem, alsoBoughtItems]);

  if (!activeItem) return null;

  const images = (
    activeItem.images && activeItem.images.length > 0
      ? activeItem.images
      : [activeItem.image || FALLBACK_IMG]
  ).filter(Boolean);

  const rawCurrentImage = images[selectedImageIdx] || FALLBACK_IMG;
  const currentHighRes = rawMainFallback[selectedImageIdx]
    ? rawCurrentImage
    : getZoomImageUrl(rawCurrentImage) || rawCurrentImage;

  const deliveryTime = shopSettings?.preparationTime || '15 mins';
  const etaShort = deliveryTime.toUpperCase();
  const addressLine =
    profile?.address || (isHindi ? 'अपना पता चुनें' : 'Select delivery location');

  const itemReviews = (reviews || []).filter((r: any) => r.productId === activeItem.id);
  const avgRating =
    itemReviews.length > 0
      ? (
          itemReviews.reduce((s: number, r: any) => s + (Number(r.rating) || 0), 0) /
          itemReviews.length
        ).toFixed(1)
      : activeItem.rating
      ? Number(activeItem.rating).toFixed(1)
      : null;

  const shopLabel = getItemShopLabel(activeItem, shops || []);
  const categoryName = (categories || []).find((c: any) => c.id === activeItem.categoryId)?.name;
  const isAvailable =
    activeItem.available !== false && (activeItem.stock === undefined || activeItem.stock > 0);

  const unitOptions: FoodVariant[] =
    activeItem.variants && activeItem.variants.length > 0
      ? activeItem.variants
      : [
          {
            id: 'default',
            name: activeItem.unit || '1 pc',
            price: activeItem.price,
            mrp:
              activeItem.discountPercentage && activeItem.discountPercentage > 0
                ? Math.round(activeItem.price / (1 - activeItem.discountPercentage / 100))
                : undefined,
            discountPercentage: activeItem.discountPercentage,
          },
        ];

  const effectiveVariant =
    selectedVariant && activeItem.variants?.some((v) => v.id === selectedVariant.id)
      ? selectedVariant
      : activeItem.variants?.[0];

  const unitPrice = effectiveVariant ? effectiveVariant.price : activeItem.price;
  const mrp =
    effectiveVariant?.mrp && effectiveVariant.mrp > unitPrice
      ? effectiveVariant.mrp
      : activeItem.discountPercentage && activeItem.discountPercentage > 0
      ? Math.round(unitPrice / (1 - activeItem.discountPercentage / 100))
      : null;
  const discountPct =
    effectiveVariant?.discountPercentage ||
    (mrp && mrp > unitPrice
      ? Math.round(((mrp - unitPrice) / mrp) * 100)
      : activeItem.discountPercentage || 0);

  const cartItemId = `${activeItem.id}-${effectiveVariant?.id || 'default'}`;
  const currentQty =
    (cart || []).find(
      (i: any) => `${i.id}-${i.selectedVariant?.id || 'default'}` === cartItemId
    )?.quantity || 0;

  const fav = isFavorite ? isFavorite(activeItem.id) : false;

  const handleSwitchProduct = (nextItem: FoodItem) => {
    setActiveItem(nextItem);
    setSelectedVariant(nextItem.variants?.[0]);
    setSelectedImageIdx(0);
    setShowMoreDetails(false);
    setRawMainFallback({});
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGalleryTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) swipeStartXRef.current = e.touches[0].clientX;
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartXRef.current === null || e.changedTouches.length !== 1 || images.length <= 1) {
      swipeStartXRef.current = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
    if (Math.abs(dx) > 45) {
      setSelectedImageIdx((prev) =>
        dx < 0 ? (prev + 1) % images.length : (prev - 1 + images.length) % images.length
      );
    }
    swipeStartXRef.current = null;
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center bg-black/50 sm:p-4">
          <motion.div
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            className="bg-[#F4F6F9] w-full h-[100dvh] sm:h-[90vh] sm:max-w-[460px] sm:rounded-3xl relative z-10 flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Blinkit-style Top Header Bar */}
            <div
              className="flex items-center gap-3 px-3.5 py-2.5 bg-white border-b border-gray-100 shrink-0 z-20"
              style={{ paddingTop: 'calc(0.625rem + env(safe-area-inset-top, 0px))' }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Go back"
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-900 hover:bg-gray-100 active:scale-90 transition-all shrink-0"
              >
                <ArrowLeft size={21} strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => setIsLocationPickerOpen(true)}
                className="flex-1 min-w-0 text-left"
              >
                <p className="text-[15px] font-extrabold text-gray-900 leading-tight truncate">
                  {isHindi ? `${deliveryTime} में डिलीवरी` : `Delivery in ${deliveryTime}`}
                </p>
                <div className="flex items-center gap-1 text-[12px] text-gray-500 mt-0.5">
                  <span className="truncate">{addressLine}</span>
                  <ChevronDown size={13} className="text-gray-700 shrink-0" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/search');
                }}
                aria-label="Search products"
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-900 hover:bg-gray-100 active:scale-90 transition-all shrink-0"
              >
                <Search size={20} strokeWidth={2.2} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div ref={scrollContainerRef} className="overflow-y-auto flex-1 overscroll-contain">
              {/* Full-Width Hero Product Gallery */}
              <div className="relative bg-[#ECEAE4] select-none">
                <div
                  className="relative aspect-[4/3.6] w-full overflow-hidden flex items-center justify-center cursor-zoom-in"
                  onClick={() => setIsLightboxOpen(true)}
                  onMouseEnter={() => setIsHovered(true)}
                  onMouseLeave={() => setIsHovered(false)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    setZoomPos({ x, y });
                  }}
                  onTouchStart={handleGalleryTouchStart}
                  onTouchEnd={handleGalleryTouchEnd}
                >
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={`${activeItem.id}-${selectedImageIdx}`}
                      initial={{ opacity: 0.5, scale: 0.99 }}
                      animate={{ opacity: isHovered ? 0 : 1, scale: 1 }}
                      exit={{ opacity: 0.5 }}
                      transition={{ duration: 0.16 }}
                      src={currentHighRes}
                      alt={activeItem.name}
                      decoding="async"
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (!rawMainFallback[selectedImageIdx] && rawCurrentImage !== currentHighRes) {
                          setRawMainFallback((prev) => ({ ...prev, [selectedImageIdx]: true }));
                        } else if (e.currentTarget.src !== FALLBACK_IMG) {
                          e.currentTarget.src = FALLBACK_IMG;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  </AnimatePresence>

                  {/* Desktop hover lens zoom */}
                  {isHovered && (
                    <div
                      className="hidden sm:block absolute inset-0 pointer-events-none bg-white"
                      style={{
                        backgroundImage: `url(${currentHighRes})`,
                        backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                        backgroundSize: '240%',
                        backgroundRepeat: 'no-repeat',
                      }}
                    />
                  )}

                  {/* Left / Right gallery arrows */}
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
                        }}
                        aria-label="Previous photo"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-12 rounded-r-xl bg-black/50 text-white flex items-center justify-center active:scale-95 transition-transform"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImageIdx((prev) => (prev + 1) % images.length);
                        }}
                        aria-label="Next photo"
                        className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-12 rounded-l-xl bg-black/50 text-white flex items-center justify-center active:scale-95 transition-transform"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </>
                  )}

                  {/* Favorite + Zoom corner controls */}
                  <div className="absolute top-3 right-3 flex flex-col gap-2">
                    {toggleFavorite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(activeItem.id);
                        }}
                        aria-label="Toggle favorite"
                        className="w-9 h-9 rounded-full bg-white/95 shadow-sm flex items-center justify-center active:scale-90 transition-transform"
                      >
                        <Heart
                          size={17}
                          className={cn(fav ? 'fill-red-500 text-red-500' : 'text-gray-700')}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsLightboxOpen(true);
                      }}
                      aria-label="Open fullscreen zoom"
                      className="w-9 h-9 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-gray-800 active:scale-90 transition-transform"
                    >
                      <ZoomIn size={17} />
                    </button>
                  </div>

                  {/* Pagination dots */}
                  {images.length > 1 && (
                    <div className="absolute bottom-7 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                      {images.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedImageIdx(i);
                          }}
                          aria-label={`Photo ${i + 1}`}
                          className={cn(
                            'h-1.5 rounded-full transition-all',
                            selectedImageIdx === i ? 'w-4 bg-gray-800' : 'w-1.5 bg-black/25'
                          )}
                        />
                      ))}
                    </div>
                  )}

                  {/* Blinkit bottom-left delivery ETA tab */}
                  <div className="absolute bottom-0 left-3 bg-white rounded-t-xl px-2.5 py-1 flex items-center gap-1 text-[10px] font-extrabold text-gray-800 tracking-wide shadow-sm">
                    <Clock size={11} className="text-gray-700" />
                    <span>{etaShort}</span>
                  </div>
                </div>
              </div>

              {/* Main White Product Info Card */}
              <div className="bg-white px-4 pt-3.5 pb-4 rounded-b-2xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex items-start justify-between gap-2">
                  <h1 className="text-[20px] font-extrabold text-gray-900 leading-snug">
                    {activeItem.name}
                  </h1>
                  {avgRating && (
                    <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-[#0C831F] bg-[#0C831F]/10 px-2 py-0.5 rounded-md mt-0.5 tabular-nums">
                      {avgRating}
                      <Star size={10} className="fill-[#0C831F]" />
                    </span>
                  )}
                </div>

                {(shopLabel || categoryName) && (
                  <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1.5">
                    {shopLabel && (
                      <>
                        <Store size={11} className="text-gray-400" />
                        <span>{shopLabel}</span>
                      </>
                    )}
                    {shopLabel && categoryName && <span>·</span>}
                    {categoryName && <span>{categoryName}</span>}
                  </p>
                )}

                {/* Select Unit */}
                <div className="mt-4">
                  <h2 className="text-[13px] font-bold text-gray-800 mb-2.5">
                    {isHindi ? 'पैक चुनें' : 'Select Unit'}
                  </h2>
                  <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar">
                    {unitOptions.map((v) => {
                      const isSelected =
                        v.id === (effectiveVariant?.id || 'default');
                      const vMrp =
                        v.mrp && v.mrp > v.price
                          ? v.mrp
                          : v.discountPercentage && v.discountPercentage > 0
                          ? Math.round(v.price / (1 - v.discountPercentage / 100))
                          : null;
                      const vOff =
                        v.discountPercentage ||
                        (vMrp && vMrp > v.price
                          ? Math.round(((vMrp - v.price) / vMrp) * 100)
                          : 0);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            if (activeItem.variants?.length) setSelectedVariant(v);
                          }}
                          className={cn(
                            'shrink-0 min-w-[116px] rounded-xl border overflow-hidden text-left transition-all',
                            isSelected
                              ? 'border-[#0C831F] bg-[#F2FBF4] shadow-[0_0_0_1px_rgba(12,131,31,0.12)]'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          )}
                        >
                          {vOff > 0 ? (
                            <div className="bg-gradient-to-r from-[#2563EB] via-[#60A5FA] to-[#DBEAFE] px-2.5 py-0.5 text-[10px] font-extrabold text-white tracking-wide">
                              {vOff}% OFF
                            </div>
                          ) : (
                            <div className="h-2" />
                          )}
                          <div className="px-2.5 py-2 tabular-nums">
                            <p className="text-[12px] font-medium text-gray-800">{v.name}</p>
                            <div className="flex items-baseline gap-1.5 mt-0.5">
                              <span className="text-[14px] font-extrabold text-gray-900">
                                ₹{v.price}
                              </span>
                              {vMrp && vMrp > v.price && (
                                <span className="text-[11px] text-gray-400 line-through">
                                  MRP ₹{vMrp}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible View Product Details */}
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowMoreDetails((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0C831F]"
                  >
                    <span>{isHindi ? 'उत्पाद विवरण देखें' : 'View product details'}</span>
                    <ChevronDown
                      size={15}
                      className={cn(
                        'transition-transform duration-200',
                        showMoreDetails && 'rotate-180'
                      )}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {showMoreDetails && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 space-y-2.5 text-[12px] text-gray-600">
                          {activeItem.description && (
                            <p className="leading-relaxed">{activeItem.description}</p>
                          )}
                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <div>
                              <span className="text-[11px] text-gray-400 block">
                                {isHindi ? 'इकाई' : 'Net quantity'}
                              </span>
                              <span className="font-semibold text-gray-900">
                                {effectiveVariant?.name || activeItem.unit || '1 pc'}
                              </span>
                            </div>
                            {shopLabel && (
                              <div>
                                <span className="text-[11px] text-gray-400 block">
                                  {isHindi ? 'दुकान' : 'Sold by'}
                                </span>
                                <span className="font-semibold text-gray-900">{shopLabel}</span>
                              </div>
                            )}
                            <div>
                              <span className="text-[11px] text-gray-400 block">
                                {isHindi ? 'उपलब्धता' : 'Availability'}
                              </span>
                              <span className="font-semibold text-[#0C831F]">
                                {isAvailable ? 'In stock' : 'Out of stock'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] text-gray-400 block">
                                {isHindi ? 'भुगतान' : 'Payment'}
                              </span>
                              <span className="font-semibold text-gray-900">Cash on Delivery</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* People also bought — 3-column Blinkit grid */}
              {alsoBoughtItems.length > 0 && (
                <section className="bg-white mt-3 px-4 py-4 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <h2 className="text-[17px] font-extrabold text-gray-900 mb-3.5">
                    {isHindi ? 'लोगों ने यह भी खरीदा' : 'People also bought'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5">
                    {alsoBoughtItems.map((prod) => (
                      <BlinkitMiniCard
                        key={prod.id}
                        product={prod}
                        etaLabel={etaShort}
                        isHindi={isHindi}
                        cart={cart}
                        onSelect={handleSwitchProduct}
                        onAdd={addToCart}
                        onUpdateQty={updateCartItemQuantity}
                      />
                    ))}
                  </div>
                  <SeeAllStrip
                    items={alsoBoughtItems}
                    label={isHindi ? 'सभी उत्पाद देखें' : 'See all products'}
                    onClick={() => {
                      onClose();
                      navigate('/search');
                    }}
                  />
                </section>
              )}

              {/* Top products in this category — 3-column Blinkit grid */}
              {topCategoryItems.length > 0 && (
                <section className="bg-white mt-3 px-4 py-4 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] mb-4">
                  <h2 className="text-[17px] font-extrabold text-gray-900 mb-3.5">
                    {isHindi ? 'इस श्रेणी के प्रमुख उत्पाद' : 'Top products in this category'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5">
                    {topCategoryItems.map((prod) => (
                      <BlinkitMiniCard
                        key={prod.id}
                        product={prod}
                        etaLabel={etaShort}
                        isHindi={isHindi}
                        cart={cart}
                        onSelect={handleSwitchProduct}
                        onAdd={addToCart}
                        onUpdateQty={updateCartItemQuantity}
                      />
                    ))}
                  </div>
                  <SeeAllStrip
                    items={topCategoryItems}
                    label={isHindi ? 'सभी उत्पाद देखें' : 'See all products'}
                    onClick={() => {
                      onClose();
                      navigate('/search');
                    }}
                  />
                </section>
              )}

              {alsoBoughtItems.length === 0 && topCategoryItems.length === 0 && (
                <div className="h-4" />
              )}
            </div>

            {/* Sticky Bottom Purchase Bar — exact Blinkit styling */}
            <div
              className="bg-white border-t border-gray-100 px-4 pt-2.5 flex items-center justify-between gap-3 shrink-0 shadow-[0_-4px_18px_rgba(0,0,0,0.05)]"
              style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="min-w-0 leading-tight">
                <p className="text-[12px] font-semibold text-gray-800 truncate">
                  {effectiveVariant?.name || activeItem.unit || '1 pc'}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5 tabular-nums flex-wrap">
                  <span className="text-[17px] font-extrabold text-gray-900">₹{unitPrice}</span>
                  {mrp && mrp > unitPrice && (
                    <span className="text-[11px] text-gray-400 line-through">MRP ₹{mrp}</span>
                  )}
                  {discountPct > 0 && (
                    <span className="text-[10px] font-bold text-[#2563EB] bg-[#EFF6FF] px-1.5 py-0.5 rounded">
                      {discountPct}% OFF
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  {isHindi ? 'सभी कर सहित' : 'Inclusive of all taxes'}
                </p>
              </div>

              <div className="shrink-0">
                <AnimatePresence mode="wait" initial={false}>
                  {!isAvailable ? (
                    <span className="h-11 px-6 rounded-xl bg-gray-100 text-gray-500 text-sm font-bold flex items-center">
                      {isHindi ? 'स्टॉक खत्म' : 'Out of stock'}
                    </span>
                  ) : currentQty > 0 ? (
                    <motion.div
                      key="pdp-stepper"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="h-11 flex items-center bg-[#0C831F] text-white rounded-xl overflow-hidden shadow-md shadow-[#0C831F]/25"
                    >
                      <button
                        type="button"
                        onClick={() => updateCartItemQuantity(cartItemId, -1)}
                        aria-label="Decrease quantity"
                        className="w-11 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Minus size={17} strokeWidth={2.8} />
                      </button>
                      <span className="min-w-[28px] text-center text-sm font-extrabold tabular-nums">
                        {currentQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartItemQuantity(cartItemId, 1)}
                        aria-label="Increase quantity"
                        className="w-11 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Plus size={17} strokeWidth={2.8} />
                      </button>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="pdp-add"
                      type="button"
                      initial={{ scale: 0.94, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.94, opacity: 0 }}
                      whileTap={{ scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      onClick={() => addToCart(activeItem, effectiveVariant)}
                      className="h-11 px-7 rounded-xl bg-[#0C831F] hover:bg-[#0A6E1A] text-white text-[14px] font-bold shadow-md shadow-[#0C831F]/25 transition-colors whitespace-nowrap"
                    >
                      {isHindi ? 'कार्ट में जोड़ें' : 'Add to cart'}
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>

          <AnimatePresence>
            {isLightboxOpen && (
              <ImageZoomLightbox
                images={images}
                initialIndex={selectedImageIdx}
                productName={activeItem.name}
                onClose={(finalIdx) => {
                  setSelectedImageIdx(finalIdx);
                  setIsLightboxOpen(false);
                }}
              />
            )}
          </AnimatePresence>

          <LocationPickerModal
            isOpen={isLocationPickerOpen}
            onClose={() => setIsLocationPickerOpen(false)}
            title={isHindi ? 'अपना पता चुनें' : 'Set Delivery Location'}
            initialAddress={profile?.address || ''}
            onConfirm={(newAddress, newCoords) => {
              updateProfile({ address: newAddress });
              updateUserLocation(newCoords);
              toast.success(isHindi ? 'पता सेव हो गया!' : 'Location saved!');
            }}
          />
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

export default FoodDetailModal;
