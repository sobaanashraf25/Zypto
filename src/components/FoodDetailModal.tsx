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
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { FoodItem, FoodVariant } from '../types';
import { useAppContext } from '../context/AppContext';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl, getZoomImageUrl, normalizeImageUrl } from '../lib/imageQuality';
import { LocationPickerModal } from './maps/LocationPickerModal';
import { useBackHandler } from '../lib/backHandler';
import { formatDate } from '../lib/dateUtils';

interface FoodDetailModalProps {
  item: FoodItem | null;
  isOpen: boolean;
  onClose: () => void;
  initialVariantId?: string;
}

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none"><rect width="240" height="240" rx="24" fill="#F4F5F7"/><rect x="64" y="72" width="112" height="96" rx="16" fill="#E5E7EB"/><path d="M84 96C84 78 100 64 120 64C140 64 156 78 156 96" stroke="#9CA3AF" stroke-width="10" stroke-linecap="round"/><circle cx="102" cy="114" r="6" fill="#9CA3AF"/><circle cx="138" cy="114" r="6" fill="#9CA3AF"/></svg>'
  );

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

  useBackHandler(true, () => {
    onClose(idx);
    return true;
  });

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
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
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
          className="min-w-[44px] min-h-[44px] rounded-full bg-gray-100 flex items-center justify-center text-gray-800 active:scale-90 transition-transform shrink-0"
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
            transition: dragStartRef.current || pinchStartRef.current ? 'none' : 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />

        {images.length > 1 && scale <= 1.02 && (
          <>
            <button
              type="button"
              onClick={() => goTo(idx - 1)}
              aria-label="Previous image"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => goTo(idx + 1)}
              aria-label="Next image"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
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
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-800 disabled:opacity-35 active:bg-white transition-colors"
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
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-800 disabled:opacity-35 active:bg-white transition-colors"
          >
            <ZoomIn size={16} />
          </button>
          {scale > 1.05 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 border-l border-gray-200 active:bg-white transition-colors"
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
                  idx === i ? 'border-[#FF5200] shadow-sm' : 'border-gray-200 opacity-60'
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

/** Instamart-styled 3-column recommendation shelf card with rolling qty stepper */
const InstamartMiniCard: React.FC<MiniProductCardProps> = ({
  product,
  etaLabel,
  isHindi,
  cart,
  onSelect,
  onAdd,
  onUpdateQty,
}) => {
  const [rawFallback, setRawFallback] = useState(false);
  const [qtyDir, setQtyDir] = useState(1);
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
    <motion.div
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(product)}
      className="flex flex-col cursor-pointer group min-w-0"
    >
      <div className="relative aspect-square rounded-[18px] overflow-hidden bg-[#F7F7FA] border border-[#EBECEF]">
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
          className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-105"
        />

        {discountPct > 0 && (
          <span className="absolute top-1.5 left-1.5 bg-[#FF5200] text-white text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md shadow-sm tracking-wide">
            {discountPct}% OFF
          </span>
        )}

        <div
          className="absolute bottom-1.5 right-1.5 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <AnimatePresence mode="wait" initial={false}>
            {totalQty > 0 ? (
              <motion.div
                key="mini-stepper"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                className="flex items-center bg-[#1BA672] text-white rounded-xl h-8 shadow-md shadow-[#1BA672]/25 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => {
                    setQtyDir(-1);
                    onUpdateQty(primaryCartId, -1);
                  }}
                  aria-label="Remove one"
                  className="w-7 h-full flex items-center justify-center active:bg-black/15"
                >
                  <Minus size={11} strokeWidth={3} />
                </button>
                <motion.span
                  key={totalQty}
                  initial={{ y: qtyDir > 0 ? 8 : -8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.14 }}
                  className="min-w-[16px] text-center text-[11px] font-extrabold tabular-nums"
                >
                  {totalQty}
                </motion.span>
                <button
                  type="button"
                  onClick={() => {
                    setQtyDir(1);
                    onUpdateQty(primaryCartId, 1);
                  }}
                  aria-label="Add one"
                  className="w-7 h-full flex items-center justify-center active:bg-black/15"
                >
                  <Plus size={11} strokeWidth={3} />
                </button>
              </motion.div>
            ) : (
              <motion.button
                key="mini-add"
                type="button"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                onClick={() => {
                  setQtyDir(1);
                  onAdd(product, defaultVariant);
                }}
                className={cn(
                  'bg-white text-[#1BA672] border border-[#D4E7DE] rounded-xl shadow-sm flex flex-col items-center justify-center px-2.5 leading-tight',
                  optionCount > 1 ? 'py-1 min-w-[58px]' : 'h-8 min-w-[54px]'
                )}
              >
                <span className="text-[11px] font-black tracking-wide">
                  {isHindi ? 'जोड़ें' : 'ADD'}
                </span>
                {optionCount > 1 && (
                  <span className="text-[8px] font-medium text-gray-500 -mt-0.5 whitespace-nowrap">
                    {optionCount} {isHindi ? 'ऑप्शन' : 'options'}
                  </span>
                )}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-0.5 min-w-0">
        <div className="flex items-center gap-1 text-[9px] font-semibold text-gray-500 uppercase tracking-wide">
          <Clock size={9} className="text-[#1BA672] shrink-0" />
          <span className="truncate">{etaLabel}</span>
        </div>
        <p className="text-[12px] font-bold text-gray-900 leading-snug line-clamp-2 min-h-[32px]">
          {product.name}
        </p>
        <span className="text-[10.5px] font-medium text-gray-500 truncate">
          {defaultVariant?.name || product.unit || '1 pc'}
        </span>
        <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
          <span className="text-[12.5px] font-extrabold text-gray-900">₹{price}</span>
          {mrp && mrp > price && (
            <span className="text-[10px] text-gray-400 line-through">₹{mrp}</span>
          )}
        </div>
      </div>
    </motion.div>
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
    className="w-full mt-3.5 py-2.5 px-3 bg-[#F6F7FA] hover:bg-[#ECEEF3] rounded-2xl flex items-center justify-center gap-2.5 transition-colors active:scale-[0.99]"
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

const galleryVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 70 : -70,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -70 : 70,
    opacity: 0,
  }),
};

const FoodDetailModal: React.FC<FoodDetailModalProps> = ({
  item,
  isOpen,
  onClose,
  initialVariantId,
}) => {
  const navigate = useNavigate();
  const {
    addToCart,
    updateCartItemQuantity,
    cart,
    totalItems,
    subtotal,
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
  const [slideDirection, setSlideDirection] = useState(1);
  const [isHovered, setIsHovered] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(true);
  const [showReviews, setShowReviews] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [orderNote, setOrderNote] = useState('');
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [rawMainFallback, setRawMainFallback] = useState<Record<number, boolean>>({});
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [qtyDirection, setQtyDirection] = useState(1);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const swipeStartXRef = useRef<number | null>(null);

  useBackHandler(isOpen && !isLightboxOpen && !isLocationPickerOpen, () => {
    onClose();
    return true;
  });

  useEffect(() => {
    if (item && isOpen) {
      setActiveItem(item);
      const matched = initialVariantId
        ? item.variants?.find((v) => v.id === initialVariantId)
        : undefined;
      setSelectedVariant(matched || item.variants?.[0]);
      setSelectedImageIdx(0);
      setSlideDirection(1);
      setIsLightboxOpen(false);
      setShowMoreDetails(true);
      setShowReviews(false);
      setIsNoteOpen(false);
      setOrderNote('');
      setRawMainFallback({});
      setIsHovered(false);
      setIsHeaderCompact(false);
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    }
  }, [item, isOpen, initialVariantId]);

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
  )
    .map((src) => normalizeImageUrl(src) || src)
    .filter(Boolean);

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
  const lowStockCount =
    activeItem.stock !== undefined && activeItem.stock > 0 && activeItem.stock <= 5
      ? activeItem.stock
      : null;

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
  const savingsAmount = mrp && mrp > unitPrice ? mrp - unitPrice : 0;

  const cartItemId = `${activeItem.id}-${effectiveVariant?.id || 'default'}`;
  const currentQty =
    (cart || []).find(
      (i: any) => `${i.id}-${i.selectedVariant?.id || 'default'}` === cartItemId
    )?.quantity || 0;

  const fav = isFavorite ? isFavorite(activeItem.id) : false;

  const goToImage = (nextIdx: number) => {
    if (images.length <= 1) return;
    const wrapped = (nextIdx + images.length) % images.length;
    setSlideDirection(nextIdx >= selectedImageIdx ? 1 : -1);
    setSelectedImageIdx(wrapped);
  };

  const handleSwitchProduct = (nextItem: FoodItem) => {
    setActiveItem(nextItem);
    setSelectedVariant(nextItem.variants?.[0]);
    setSelectedImageIdx(0);
    setSlideDirection(1);
    setShowMoreDetails(true);
    setShowReviews(false);
    setIsNoteOpen(false);
    setOrderNote('');
    setRawMainFallback({});
    setIsHeaderCompact(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleShare = async () => {
    const shareText = `${activeItem.name} (${effectiveVariant?.name || activeItem.unit || '1 pc'}) at ₹${unitPrice} on Zypto!`;
    const shareUrl = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({
          title: activeItem.name,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      toast.success(isHindi ? 'प्रोडक्ट लिंक कॉपी हो गया' : 'Product link copied!');
    } catch {
      // User dismissed share sheet cleanly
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
      if (dx < 0) {
        setSlideDirection(1);
        setSelectedImageIdx((prev) => (prev + 1) % images.length);
      } else {
        setSlideDirection(-1);
        setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
      }
    }
    swipeStartXRef.current = null;
  };

  const handleBodyScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const nextCompact = scrollTop > 180;
    if (nextCompact !== isHeaderCompact) {
      setIsHeaderCompact(nextCompact);
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] sm:p-4">
          <motion.div
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', damping: 32, stiffness: 360, mass: 0.85 }}
            className="bg-[#F4F5F7] w-full h-[100dvh] sm:h-[90vh] sm:max-w-[460px] sm:rounded-[28px] relative z-10 flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Instamart Scroll-Aware Sticky Top Bar */}
            <div
              className="flex items-center gap-2 px-3 py-2 bg-white border-b border-[#EFEFF2] shrink-0 z-20"
              style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Go back"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-gray-900 hover:bg-gray-100 active:scale-90 transition-all shrink-0"
              >
                <ArrowLeft size={21} strokeWidth={2.3} />
              </button>

              <div className="flex-1 min-w-0">
                <AnimatePresence mode="wait" initial={false}>
                  {isHeaderCompact ? (
                    <motion.div
                      key="compact-title"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="min-w-0"
                    >
                      <p className="text-[14px] font-extrabold text-gray-900 truncate leading-tight">
                        {activeItem.name}
                      </p>
                      <p className="text-[11px] font-semibold text-gray-500 truncate tabular-nums">
                        {effectiveVariant?.name || activeItem.unit || '1 pc'} · ₹{unitPrice}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="location-header"
                      type="button"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => setIsLocationPickerOpen(true)}
                      className="w-full min-w-0 text-left py-1"
                    >
                      <div className="flex items-center gap-1.5">
                        <Zap size={13} className="text-[#FF5200] fill-[#FF5200] shrink-0" />
                        <p className="text-[14px] font-extrabold text-gray-900 leading-tight truncate">
                          {isHindi ? `${deliveryTime} में डिलीवरी` : `${deliveryTime} delivery`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[11.5px] text-gray-500 mt-0.5">
                        <span className="truncate">{addressLine}</span>
                        <ChevronDown size={13} className="text-gray-700 shrink-0" />
                      </div>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-gray-800 hover:bg-gray-100 active:scale-90 transition-all shrink-0"
              >
                <Share2 size={18} strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/search');
                }}
                aria-label="Search products"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-gray-900 hover:bg-gray-100 active:scale-90 transition-all shrink-0"
              >
                <Search size={19} strokeWidth={2.2} />
              </button>
            </div>

            {/* Scrollable Instamart Body */}
            <div
              ref={scrollContainerRef}
              onScroll={handleBodyScroll}
              className="overflow-y-auto flex-1 overscroll-contain"
            >
              {/* Instamart Studio Showcase Gallery */}
              <div className="relative bg-white pb-3 select-none">
                <div
                  className="relative w-full h-[290px] sm:h-[320px] overflow-hidden flex items-center justify-center cursor-zoom-in bg-gradient-to-b from-[#F8F8FA] via-[#FBFBFD] to-white"
                  onClick={() => setIsLightboxOpen(true)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && typeof window !== 'undefined' && window.innerWidth >= 640) {
                      setIsHovered(true);
                    }
                  }}
                  onPointerLeave={() => setIsHovered(false)}
                  onMouseMove={(e) => {
                    if (!isHovered) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    setZoomPos({ x, y });
                  }}
                  onTouchStart={handleGalleryTouchStart}
                  onTouchEnd={handleGalleryTouchEnd}
                >
                  <AnimatePresence mode="wait" custom={slideDirection} initial={false}>
                    <motion.img
                      key={`${activeItem.id}-${selectedImageIdx}-${currentHighRes}`}
                      custom={slideDirection}
                      variants={galleryVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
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
                      className="w-full h-full object-contain p-5 drop-shadow-[0_12px_22px_rgba(15,23,42,0.08)]"
                    />
                  </AnimatePresence>

                  {/* Desktop hover magnifier (never covers mobile screens) */}
                  {isHovered && (
                    <div
                      className="hidden sm:block absolute inset-0 z-10 pointer-events-none bg-white"
                      style={{
                        backgroundImage: `url(${currentHighRes})`,
                        backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                        backgroundSize: '230%',
                        backgroundRepeat: 'no-repeat',
                      }}
                    />
                  )}

                  {/* Instamart Top-Left Discount / Bestseller Tag */}
                  <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start pointer-events-none">
                    {discountPct > 0 && isAvailable && (
                      <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-[#FF5200] text-white text-[10.5px] font-black px-2.5 py-1 rounded-lg shadow-md shadow-[#FF5200]/25 tracking-wide"
                      >
                        {discountPct}% OFF
                      </motion.div>
                    )}
                    {lowStockCount !== null && (
                      <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {isHindi ? `सिर्फ ${lowStockCount} बचा है` : `Only ${lowStockCount} left`}
                      </span>
                    )}
                  </div>

                  {/* Desktop Left/Right Gallery Arrows */}
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToImage(selectedImageIdx - 1);
                        }}
                        aria-label="Previous photo"
                        className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToImage(selectedImageIdx + 1);
                        }}
                        aria-label="Next photo"
                        className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 border border-gray-200 shadow-sm items-center justify-center text-gray-800 active:scale-95"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </>
                  )}

                  {/* Top-Right Heart & Fullscreen Zoom */}
                  <div className="absolute top-3 right-3 flex flex-col gap-2">
                    {toggleFavorite && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.78 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(activeItem.id);
                        }}
                        aria-label="Toggle favorite"
                        className="w-10 h-10 rounded-full bg-white/95 border border-gray-100 shadow-sm flex items-center justify-center"
                      >
                        <motion.span
                          key={fav ? 'fav' : 'no-fav'}
                          initial={{ scale: 0.6 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                          className="flex items-center justify-center"
                        >
                          <Heart
                            size={18}
                            className={cn(fav ? 'fill-[#FF5200] text-[#FF5200]' : 'text-gray-700')}
                          />
                        </motion.span>
                      </motion.button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsLightboxOpen(true);
                      }}
                      aria-label="Open fullscreen zoom"
                      className="w-10 h-10 rounded-full bg-white/95 border border-gray-100 shadow-sm flex items-center justify-center text-gray-800 active:scale-90 transition-transform"
                    >
                      <ZoomIn size={17} />
                    </button>
                  </div>

                  {/* Bottom-Left Express Delivery ETA Stamp */}
                  <div className="absolute bottom-2.5 left-3.5 bg-white/95 backdrop-blur-sm border border-gray-200/80 rounded-lg px-2.5 py-1 flex items-center gap-1 text-[10px] font-extrabold text-gray-800 tracking-wide shadow-xs">
                    <Zap size={11} className="text-[#1BA672] fill-[#1BA672]" />
                    <span>{etaShort}</span>
                  </div>

                  {/* Instamart Expanding Gallery Dots */}
                  {images.length > 1 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/85 backdrop-blur-sm px-2.5 py-1 rounded-full border border-gray-100">
                      {images.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            goToImage(i);
                          }}
                          aria-label={`Photo ${i + 1}`}
                          className="relative h-1.5 flex items-center"
                        >
                          <span
                            className={cn(
                              'block h-1.5 rounded-full transition-all duration-200',
                              selectedImageIdx === i ? 'w-5 bg-[#FF5200]' : 'w-1.5 bg-gray-300'
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Multi-Photo Thumbnail Switcher */}
                {images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto px-4 pt-2 pb-1 hide-scrollbar">
                    {images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => goToImage(i)}
                        className={cn(
                          'w-13 h-13 rounded-xl overflow-hidden border-2 p-1 bg-[#F8F8FA] shrink-0 transition-all',
                          selectedImageIdx === i
                            ? 'border-[#FF5200] bg-[#FFF7F2] scale-102'
                            : 'border-gray-200 opacity-70 hover:opacity-100'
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

              {/* Main Product Summary & Instamart Pack Selector */}
              <div className="bg-white mt-2 px-4 pt-4 pb-5 rounded-3xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                {(shopLabel || categoryName) && (
                  <p className="text-[11px] font-semibold text-gray-500 flex items-center gap-1.5 mb-1">
                    {shopLabel && (
                      <>
                        <Store size={11} className="text-[#FF5200] shrink-0" />
                        <span>{shopLabel}</span>
                      </>
                    )}
                    {shopLabel && categoryName && <span aria-hidden="true">·</span>}
                    {categoryName && <span>{categoryName}</span>}
                  </p>
                )}

                <div className="flex items-start justify-between gap-2.5">
                  <h1 className="text-[20px] font-extrabold text-gray-900 leading-snug tracking-tight">
                    {activeItem.name}
                  </h1>
                  {avgRating && (
                    <button
                      type="button"
                      onClick={() => setShowReviews((prev) => !prev)}
                      className="shrink-0 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1BA672] bg-[#EBF9F2] px-2 py-1 rounded-lg mt-0.5 tabular-nums active:scale-95 transition-transform"
                    >
                      <Star size={11} className="fill-[#1BA672]" />
                      <span>{avgRating}</span>
                      {itemReviews.length > 0 && (
                        <span className="text-gray-500 font-semibold">({itemReviews.length})</span>
                      )}
                    </button>
                  )}
                </div>

                {/* Live Rolling Price Summary */}
                <div className="flex items-baseline gap-2 mt-2.5 tabular-nums flex-wrap">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={`${effectiveVariant?.id || 'default'}-${unitPrice}`}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -8, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="text-[22px] font-black text-gray-900 leading-none"
                    >
                      ₹{unitPrice}
                    </motion.span>
                  </AnimatePresence>
                  {mrp && mrp > unitPrice && (
                    <span className="text-[13px] text-gray-400 line-through">MRP ₹{mrp}</span>
                  )}
                  {savingsAmount > 0 && (
                    <span className="text-[11px] font-extrabold text-[#1BA672]">
                      Save ₹{savingsAmount}
                    </span>
                  )}
                </div>

                {/* Instamart Pack / Variant Cards */}
                <div className="mt-4 pt-4 border-t border-[#F1F2F4]">
                  <div className="flex items-center justify-between mb-2.5">
                    <h2 className="text-[13px] font-extrabold text-gray-900">
                      {isHindi ? 'पैकेट / मात्रा चुनें' : 'Choose Pack Size'}
                    </h2>
                    <span className="text-[11px] font-medium text-gray-500">
                      {unitOptions.length} {unitOptions.length === 1 ? 'option' : 'options'}
                    </span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar">
                    {unitOptions.map((v) => {
                      const isSelected = v.id === (effectiveVariant?.id || 'default');
                      const variantCartQty =
                        (cart || []).find(
                          (c: any) =>
                            `${c.id}-${c.selectedVariant?.id || 'default'}` ===
                            `${activeItem.id}-${v.id}`
                        )?.quantity || 0;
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
                        <motion.button
                          key={v.id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            if (activeItem.variants?.length) setSelectedVariant(v);
                          }}
                          className={cn(
                            'shrink-0 min-w-[122px] rounded-2xl border text-left relative overflow-hidden transition-colors',
                            isSelected
                              ? 'border-[#FF5200] bg-[#FFF7F2]'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          )}
                        >
                          {vOff > 0 ? (
                            <div
                              className={cn(
                                'px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide',
                                isSelected
                                  ? 'bg-[#FF5200] text-white'
                                  : 'bg-[#FFF0E8] text-[#D94600]'
                              )}
                            >
                              {vOff}% OFF
                            </div>
                          ) : (
                            <div className="h-2" />
                          )}

                          <div className="px-3 py-2 tabular-nums">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[12.5px] font-bold text-gray-900">{v.name}</p>
                              {variantCartQty > 0 && (
                                <span className="text-[10px] font-black text-[#1BA672]">
                                  ×{variantCartQty}
                                </span>
                              )}
                            </div>
                            <div className="flex items-baseline gap-1.5 mt-1">
                              <span className="text-[14px] font-black text-gray-900">
                                ₹{v.price}
                              </span>
                              {vMrp && vMrp > v.price && (
                                <span className="text-[11px] text-gray-400 line-through">
                                  ₹{vMrp}
                                </span>
                              )}
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Instamart 3-Pillar Service Guarantees */}
                <div className="mt-4 pt-4 border-t border-[#F1F2F4] grid grid-cols-3 gap-2 text-center">
                  <div className="flex flex-col items-center gap-1 py-1.5">
                    <div className="w-8 h-8 rounded-full bg-[#FFF4EE] text-[#FF5200] flex items-center justify-center">
                      <Zap size={15} />
                    </div>
                    <span className="text-[10.5px] font-bold text-gray-800 leading-tight">
                      {etaShort}
                    </span>
                    <span className="text-[9.5px] text-gray-500">
                      {isHindi ? 'तेज डिलीवरी' : 'Superfast'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1.5 border-x border-[#F1F2F4]">
                    <div className="w-8 h-8 rounded-full bg-[#EBF9F2] text-[#1BA672] flex items-center justify-center">
                      <ShieldCheck size={15} />
                    </div>
                    <span className="text-[10.5px] font-bold text-gray-800 leading-tight">
                      {isHindi ? 'ताज़ा क्वालिटी' : 'Fresh Quality'}
                    </span>
                    <span className="text-[9.5px] text-gray-500">
                      {isHindi ? 'क्वालिटी चेक' : 'Assured'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1.5">
                    <div className="w-8 h-8 rounded-full bg-[#F3F4F6] text-gray-800 flex items-center justify-center">
                      <RotateCcw size={15} />
                    </div>
                    <span className="text-[10.5px] font-bold text-gray-800 leading-tight">
                      {isHindi ? 'आसान सहायता' : 'Easy Support'}
                    </span>
                    <span className="text-[9.5px] text-gray-500">
                      {isHindi ? 'तुरंत मदद' : 'Doorstep Help'}
                    </span>
                  </div>
                </div>

                {/* Special Packing / Cooking Note Toggle */}
                <div className="mt-3 pt-3 border-t border-[#F1F2F4]">
                  <button
                    type="button"
                    onClick={() => setIsNoteOpen((p) => !p)}
                    className="text-[12px] font-bold text-gray-700 hover:text-gray-900 flex items-center justify-between w-full py-1"
                  >
                    <span>
                      {isHindi ? 'दुकानदार के लिए नोट जोड़ें (वैकल्पिक)' : 'Add note for shop (optional)'}
                    </span>
                    <span className="text-[11px] font-bold text-[#FF5200]">
                      {isNoteOpen ? (isHindi ? 'छुपाएं' : 'Hide') : orderNote ? (isHindi ? 'बदलें' : 'Edit') : (isHindi ? '+ जोड़ें' : '+ Add')}
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isNoteOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <input
                          type="text"
                          value={orderNote}
                          onChange={(e) => setOrderNote(e.target.value)}
                          placeholder={isHindi ? 'जैसे: थोड़ा हरा चुनें / कम मसाला...' : 'e.g. Pick fresh green pack, extra spicy...'}
                          maxLength={120}
                          className="mt-2 w-full bg-[#F6F7FA] border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-900 outline-none focus:border-[#FF5200]"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Instamart Product Highlights & Details Accordion */}
                <div className="mt-3 pt-3 border-t border-[#F1F2F4]">
                  <button
                    type="button"
                    onClick={() => setShowMoreDetails((prev) => !prev)}
                    className="w-full flex items-center justify-between py-1 text-left"
                  >
                    <span className="text-[14px] font-extrabold text-gray-900">
                      {isHindi ? 'उत्पाद विवरण' : 'Product Highlights & Details'}
                    </span>
                    <ChevronDown
                      size={16}
                      className={cn(
                        'text-gray-600 transition-transform duration-200',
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
                        <div className="pt-2.5 space-y-3 text-[12.5px] text-gray-600">
                          {activeItem.description && (
                            <p className="leading-relaxed text-gray-700">{activeItem.description}</p>
                          )}
                          <div className="grid grid-cols-2 gap-3 pt-1 bg-[#F8F9FB] p-3 rounded-2xl">
                            <div>
                              <span className="text-[10.5px] text-gray-400 block">
                                {isHindi ? 'मात्रा' : 'Pack Size'}
                              </span>
                              <span className="font-bold text-gray-900">
                                {effectiveVariant?.name || activeItem.unit || '1 pc'}
                              </span>
                            </div>
                            {shopLabel && (
                              <div>
                                <span className="text-[10.5px] text-gray-400 block">
                                  {isHindi ? 'विक्रेता' : 'Seller'}
                                </span>
                                <span className="font-bold text-gray-900">{shopLabel}</span>
                              </div>
                            )}
                            <div>
                              <span className="text-[10.5px] text-gray-400 block">
                                {isHindi ? 'उपलब्धता' : 'Stock Status'}
                              </span>
                              <span className={cn('font-bold', isAvailable ? 'text-[#1BA672]' : 'text-red-500')}>
                                {isAvailable
                                  ? lowStockCount !== null
                                    ? `${lowStockCount} left in stock`
                                    : isHindi
                                    ? 'उपलब्ध'
                                    : 'In stock'
                                  : isHindi
                                  ? 'खत्म'
                                  : 'Out of stock'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10.5px] text-gray-400 block">
                                {isHindi ? 'भुगतान' : 'Payment'}
                              </span>
                              <span className="font-bold text-gray-900">Cash on Delivery</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Verified Customer Reviews Accordion */}
                <div className="mt-3 pt-3 border-t border-[#F1F2F4]">
                  <button
                    type="button"
                    onClick={() => setShowReviews((prev) => !prev)}
                    className="w-full flex items-center justify-between py-1 text-left"
                  >
                    <span className="text-[14px] font-extrabold text-gray-900">
                      {isHindi
                        ? `ग्राहकों की समीक्षा (${itemReviews.length})`
                        : `Customer Reviews (${itemReviews.length})`}
                    </span>
                    <ChevronDown
                      size={16}
                      className={cn(
                        'text-gray-600 transition-transform duration-200',
                        showReviews && 'rotate-180'
                      )}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {showReviews && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-2.5 space-y-2.5">
                          {itemReviews.length === 0 ? (
                            <p className="text-xs text-gray-500 py-2">
                              {isHindi
                                ? 'अभी कोई समीक्षा नहीं है। ऑर्डर के बाद अपनी समीक्षा दें!'
                                : 'No written reviews yet. Order now and be the first to review!'}
                            </p>
                          ) : (
                            itemReviews.slice(0, 4).map((rev: any) => (
                              <div
                                key={rev.id}
                                className="bg-[#F8F9FB] rounded-2xl p-3 space-y-1 border border-gray-100"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-gray-900 truncate">
                                    {rev.userName || 'Zypto Customer'}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#1BA672] tabular-nums shrink-0">
                                    {rev.rating}
                                    <Star size={10} className="fill-[#1BA672]" />
                                  </span>
                                </div>
                                {rev.comment && (
                                  <p className="text-xs text-gray-700 leading-relaxed">{rev.comment}</p>
                                )}
                                {rev.createdAt && (
                                  <p className="text-[10px] text-gray-400">
                                    {formatDate(rev.createdAt)}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Instamart "Frequently Bought Together" 3-Column Grid */}
              {alsoBoughtItems.length > 0 && (
                <section className="bg-white mt-2.5 px-4 py-4 rounded-3xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <h2 className="text-[16px] font-extrabold text-gray-900 mb-3.5">
                    {isHindi ? 'लोगों ने यह भी खरीदा' : 'Pair it with'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5">
                    {alsoBoughtItems.map((prod) => (
                      <InstamartMiniCard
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
                    label={isHindi ? 'सभी उत्पाद देखें' : 'Browse full catalog'}
                    onClick={() => {
                      onClose();
                      navigate('/search');
                    }}
                  />
                </section>
              )}

              {/* Instamart "Similar Products" 3-Column Grid */}
              {topCategoryItems.length > 0 && (
                <section className="bg-white mt-2.5 px-4 py-4 rounded-3xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] mb-4">
                  <h2 className="text-[16px] font-extrabold text-gray-900 mb-3.5">
                    {isHindi ? 'मिलते-जुलते उत्पाद' : 'Similar Products'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5">
                    {topCategoryItems.map((prod) => (
                      <InstamartMiniCard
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
                    label={isHindi ? 'और देखें' : 'Explore category'}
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

            {/* Instamart Sticky Bottom CTA & Quick View Cart Dock */}
            <div
              className="bg-white border-t border-gray-100 px-4 pt-2.5 flex flex-col gap-2 shrink-0 shadow-[0_-6px_22px_rgba(0,0,0,0.06)] z-20"
              style={{ paddingBottom: 'calc(0.7rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5 tabular-nums flex-wrap">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={unitPrice * Math.max(1, currentQty)}
                        initial={{ y: 6, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -6, opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="text-[18px] font-black text-gray-900"
                      >
                        ₹{unitPrice * Math.max(1, currentQty)}
                      </motion.span>
                    </AnimatePresence>
                    {mrp && mrp > unitPrice && (
                      <span className="text-[11px] text-gray-400 line-through">
                        ₹{mrp * Math.max(1, currentQty)}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="text-[10px] font-extrabold text-[#FF5200]">
                        {discountPct}% OFF
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-gray-500 truncate mt-0.5">
                    {effectiveVariant?.name || activeItem.unit || '1 pc'} · {isHindi ? 'सभी कर सहित' : 'Incl. all taxes'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {totalItems > 0 && (
                    <motion.button
                      type="button"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        onClose();
                        navigate('/cart');
                      }}
                      className="h-11 px-3 rounded-2xl bg-[#FFF4EE] border border-[#FFD6C2] text-[#D94600] text-xs font-extrabold flex items-center gap-1.5 tabular-nums"
                    >
                      <ShoppingBag size={14} />
                      <span>{totalItems} · ₹{subtotal}</span>
                    </motion.button>
                  )}

                  <AnimatePresence mode="wait" initial={false}>
                    {!isAvailable ? (
                      <span className="h-11 px-5 rounded-2xl bg-gray-100 text-gray-500 text-sm font-bold flex items-center">
                        {isHindi ? 'स्टॉक खत्म' : 'Out of stock'}
                      </span>
                    ) : currentQty > 0 ? (
                      <motion.div
                        key="pdp-stepper"
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                        className="h-11 flex items-center bg-[#1BA672] text-white rounded-2xl overflow-hidden shadow-md shadow-[#1BA672]/25"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setQtyDirection(-1);
                            updateCartItemQuantity(cartItemId, -1);
                          }}
                          aria-label="Decrease quantity"
                          className="w-11 h-full flex items-center justify-center active:bg-black/15"
                        >
                          <Minus size={17} strokeWidth={2.8} />
                        </button>
                        <motion.span
                          key={currentQty}
                          initial={{ y: qtyDirection > 0 ? 10 : -10, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{ duration: 0.14 }}
                          className="min-w-[26px] text-center text-sm font-black tabular-nums"
                        >
                          {currentQty}
                        </motion.span>
                        <button
                          type="button"
                          onClick={() => {
                            setQtyDirection(1);
                            updateCartItemQuantity(cartItemId, 1);
                          }}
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
                        transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                        onClick={() => {
                          setQtyDirection(1);
                          addToCart(activeItem, effectiveVariant, orderNote.trim() || undefined);
                        }}
                        className="h-11 px-6 rounded-2xl bg-[#1BA672] hover:bg-[#158F61] text-white text-[14px] font-extrabold shadow-md shadow-[#1BA672]/25 transition-colors whitespace-nowrap"
                      >
                        {isHindi ? 'कार्ट में जोड़ें' : 'Add to Cart'}
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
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
