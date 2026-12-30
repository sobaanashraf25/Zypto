import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Star,
  Plus,
  Minus,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Store,
  Heart,
  ShoppingBag,
  ShieldCheck,
  Clock,
  Tag,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FoodItem, FoodVariant } from '../types';
import { useAppContext } from '../context/AppContext';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl, getZoomImageUrl } from '../lib/imageQuality';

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

/** Blinkit-style fullscreen pinch-to-zoom, double-tap & pan viewer */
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
        // Double tap toggles 1x <-> 2.5x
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
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          ox: offset.x,
          oy: offset.y,
        };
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
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[900] bg-white flex flex-col select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle bg-white z-20 shrink-0">
        <div className="min-w-0 pr-3">
          <p className="text-sm font-semibold text-text-primary truncate">{productName}</p>
          <p className="text-[11px] text-text-muted">
            {scale > 1.05
              ? `${scale.toFixed(1)}× zoom • Drag to pan`
              : 'Pinch or double-tap to zoom'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onClose(idx)}
          aria-label="Close zoom viewer"
          className="w-9 h-9 rounded-full bg-bg-sub border border-border-subtle flex items-center justify-center text-text-primary active:scale-90 transition-transform shrink-0"
        >
          <X size={18} />
        </button>
      </div>

      {/* Main Zoom Stage */}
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
            filter: 'contrast(1.03) saturate(1.04)',
          }}
        />

        {images.length > 1 && scale <= 1.02 && (
          <>
            <button
              type="button"
              onClick={() => goTo(idx - 1)}
              aria-label="Previous image"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border border-border-subtle shadow-soft items-center justify-center text-text-primary active:scale-95"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => goTo(idx + 1)}
              aria-label="Next image"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border border-border-subtle shadow-soft items-center justify-center text-text-primary active:scale-95"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      {/* Bottom Controls + Thumbnails */}
      <div className="px-4 py-3 border-t border-border-subtle bg-white flex flex-col items-center gap-3 z-20 shrink-0">
        <div className="flex items-center gap-2 bg-bg-sub border border-border-subtle rounded-full p-1">
          <button
            type="button"
            onClick={() => applyScale(scale - 0.5)}
            disabled={scale <= 1}
            aria-label="Zoom out"
            className="w-8 h-8 rounded-full flex items-center justify-center text-text-primary disabled:opacity-35 active:bg-white transition-colors"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-xs font-bold text-text-primary min-w-[44px] text-center">
            {scale.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => applyScale(scale + 0.5)}
            disabled={scale >= 4}
            aria-label="Zoom in"
            className="w-8 h-8 rounded-full flex items-center justify-center text-text-primary disabled:opacity-35 active:bg-white transition-colors"
          >
            <ZoomIn size={16} />
          </button>
          {scale > 1.05 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="w-8 h-8 rounded-full flex items-center justify-center text-text-secondary border-l border-border-subtle active:bg-white transition-colors"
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
                  idx === i ? 'border-accent shadow-sm' : 'border-border-subtle opacity-60'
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

const FoodDetailModal: React.FC<FoodDetailModalProps> = ({ item, isOpen, onClose }) => {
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
  const [rawMainFallback, setRawMainFallback] = useState<Record<number, boolean>>({});
  const swipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (item && isOpen) {
      setActiveItem(item);
      setSelectedVariant(item.variants?.[0]);
      setSelectedImageIdx(0);
      setIsLightboxOpen(false);
      setShowMoreDetails(false);
      setRawMainFallback({});
    }
  }, [item, isOpen]);

  // Lock body scroll only while modal is open, cleanly restore on close
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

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

  const unitPrice = selectedVariant ? selectedVariant.price : activeItem.price;
  const mrp =
    selectedVariant?.mrp && selectedVariant.mrp > unitPrice
      ? selectedVariant.mrp
      : activeItem.discountPercentage && activeItem.discountPercentage > 0
      ? Math.round(unitPrice / (1 - activeItem.discountPercentage / 100))
      : null;
  const discountPct =
    selectedVariant?.discountPercentage ||
    (mrp && mrp > unitPrice ? Math.round(((mrp - unitPrice) / mrp) * 100) : activeItem.discountPercentage || 0);

  const cartItemId = `${activeItem.id}-${selectedVariant?.id || 'default'}`;
  const currentQty =
    (cart || []).find(
      (i: any) => `${i.id}-${i.selectedVariant?.id || 'default'}` === cartItemId
    )?.quantity || 0;

  const similarItems = (foodItems || [])
    .filter(
      (f: FoodItem) =>
        f.categoryId === activeItem.categoryId &&
        f.id !== activeItem.id &&
        f.stock !== 0 &&
        f.available !== false
    )
    .slice(0, 8);

  const fav = isFavorite ? isFavorite(activeItem.id) : false;

  const handleMainAdd = () => {
    addToCart(activeItem, selectedVariant);
  };

  const handleMainQty = (delta: number) => {
    updateCartItemQuantity(cartItemId, delta);
  };

  const handleSwitchProduct = (nextItem: FoodItem) => {
    setActiveItem(nextItem);
    setSelectedVariant(nextItem.variants?.[0]);
    setSelectedImageIdx(0);
    setShowMoreDetails(false);
    setRawMainFallback({});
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
        <div className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
          />

          {/* Modal Sheet */}
          <motion.div
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            className="bg-bg-card w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-lg rounded-t-3xl sm:rounded-3xl relative z-10 flex flex-col overflow-hidden shadow-2xl border border-border-subtle"
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle bg-bg-card/95 backdrop-blur-sm shrink-0">
              <div className="min-w-0 pr-2">
                <p className="text-[11px] font-medium text-text-muted truncate">
                  {categoryName || (isHindi ? 'उत्पाद विवरण' : 'Product details')}
                  {shopLabel ? ` • ${shopLabel}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {toggleFavorite && (
                  <button
                    type="button"
                    onClick={() => toggleFavorite(activeItem.id)}
                    aria-label="Save to favorites"
                    className="w-8 h-8 rounded-full bg-bg-sub border border-border-subtle flex items-center justify-center text-text-secondary active:scale-90 transition-transform"
                  >
                    <Heart
                      size={16}
                      className={cn(fav ? 'fill-red-500 text-red-500' : 'text-text-secondary')}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close product details"
                  className="w-8 h-8 rounded-full bg-bg-sub border border-border-subtle flex items-center justify-center text-text-primary active:scale-90 transition-transform"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto flex-1 overscroll-contain">
              {/* Blinkit-style Crisp Product Image Gallery */}
              <div className="bg-white border-b border-border-subtle px-4 pt-4 pb-3">
                <div
                  className="relative aspect-square max-h-[340px] w-full mx-auto rounded-2xl overflow-hidden bg-white flex items-center justify-center cursor-zoom-in select-none"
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
                      initial={{ opacity: 0.4, scale: 0.98 }}
                      animate={{ opacity: isHovered ? 0 : 1, scale: 1 }}
                      exit={{ opacity: 0.4 }}
                      transition={{ duration: 0.18 }}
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
                      className="w-full h-full object-contain p-3"
                      style={{ filter: 'contrast(1.03) saturate(1.04)' }}
                    />
                  </AnimatePresence>

                  {/* Desktop Smooth Lens Zoom */}
                  {isHovered && (
                    <div
                      className="hidden sm:block absolute inset-0 pointer-events-none bg-white"
                      style={{
                        backgroundImage: `url(${currentHighRes})`,
                        backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                        backgroundSize: '260%',
                        backgroundRepeat: 'no-repeat',
                        filter: 'contrast(1.03) saturate(1.04)',
                      }}
                    />
                  )}

                  {discountPct > 0 && isAvailable && (
                    <span className="absolute top-2.5 left-2.5 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                      {discountPct}% OFF
                    </span>
                  )}

                  {/* Tap-to-zoom button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsLightboxOpen(true);
                    }}
                    className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-white/95 backdrop-blur-sm border border-border-subtle shadow-sm rounded-full px-2.5 py-1 text-[11px] font-semibold text-text-primary active:scale-95 transition-transform"
                  >
                    <ZoomIn size={13} className="text-accent" />
                    <span>{isHindi ? 'ज़ूम' : 'Zoom'}</span>
                  </button>
                </div>

                {/* Pagination Dots & Thumbnails */}
                {images.length > 1 && (
                  <div className="mt-3 flex flex-col items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      {images.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSelectedImageIdx(i)}
                          aria-label={`View image ${i + 1}`}
                          className={cn(
                            'h-1.5 rounded-full transition-all',
                            selectedImageIdx === i ? 'w-4 bg-accent' : 'w-1.5 bg-border-strong'
                          )}
                        />
                      ))}
                    </div>
                    <div className="flex gap-2 overflow-x-auto max-w-full pb-0.5 hide-scrollbar">
                      {images.map((img, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSelectedImageIdx(i)}
                          className={cn(
                            'w-14 h-14 rounded-xl border-2 p-1 bg-white shrink-0 transition-all',
                            selectedImageIdx === i
                              ? 'border-accent shadow-sm'
                              : 'border-border-subtle opacity-70 hover:opacity-100'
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
                  </div>
                )}
              </div>

              {/* Main Product Details */}
              <div className="p-4 space-y-5">
                {/* Title + Meta */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary bg-bg-sub border border-border-subtle px-2 py-0.5 rounded-md">
                      <Clock size={11} className="text-accent" />
                      {isHindi ? 'तेज़ डिलीवरी' : 'Fast delivery'}
                    </span>
                    {shopLabel && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary bg-bg-sub border border-border-subtle px-2 py-0.5 rounded-md">
                        <Store size={11} />
                        {shopLabel}
                      </span>
                    )}
                    {avgRating && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent bg-accent/10 px-2 py-0.5 rounded-md">
                        {avgRating}
                        <Star size={10} className="fill-accent" />
                        {itemReviews.length > 0 && (
                          <span className="font-normal text-text-secondary">
                            ({itemReviews.length})
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-text-primary leading-snug">
                    {activeItem.name}
                  </h2>
                  <p className="text-xs font-medium text-text-muted">
                    {selectedVariant?.name || activeItem.unit || '1 pc'}
                  </p>
                </div>

                {/* Variant Selector */}
                {activeItem.variants && activeItem.variants.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-text-primary">
                      {isHindi ? 'पैक चुनें' : 'Select unit'}
                    </h3>
                    <div className="flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar">
                      {activeItem.variants.map((v) => {
                        const isSelected = selectedVariant?.id === v.id;
                        const vQty =
                          (cart || []).find(
                            (i: any) =>
                              `${i.id}-${i.selectedVariant?.id || 'default'}` ===
                              `${activeItem.id}-${v.id}`
                          )?.quantity || 0;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariant(v)}
                            className={cn(
                              'shrink-0 min-w-[96px] px-3 py-2.5 rounded-xl border text-left transition-all relative',
                              isSelected
                                ? 'border-accent bg-accent/5 shadow-sm'
                                : 'border-border-subtle bg-bg-card hover:border-border-strong'
                            )}
                          >
                            {v.discountPercentage && v.discountPercentage > 0 && (
                              <span className="absolute -top-2 left-2 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                {v.discountPercentage}% OFF
                              </span>
                            )}
                            <p className="text-xs font-semibold text-text-primary">{v.name}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-xs font-bold text-text-primary">₹{v.price}</span>
                              {v.mrp && v.mrp > v.price && (
                                <span className="text-[10px] text-text-muted line-through">
                                  ₹{v.mrp}
                                </span>
                              )}
                            </div>
                            {vQty > 0 && (
                              <span className="text-[10px] font-bold text-accent mt-0.5 block">
                                {vQty} in cart
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Product Highlights */}
                {(activeItem.description || activeItem.unit) && (
                  <div className="bg-bg-sub/60 border border-border-subtle rounded-2xl p-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowMoreDetails((v) => !v)}
                      className="w-full flex items-center justify-between text-left"
                    >
                      <span className="text-xs font-bold text-text-primary">
                        {isHindi ? 'उत्पाद जानकारी' : 'Product highlights'}
                      </span>
                      <ChevronRight
                        size={15}
                        className={cn(
                          'text-text-muted transition-transform',
                          showMoreDetails && 'rotate-90'
                        )}
                      />
                    </button>
                    {activeItem.description && (
                      <p
                        className={cn(
                          'text-xs text-text-secondary leading-relaxed',
                          !showMoreDetails && 'line-clamp-3'
                        )}
                      >
                        {activeItem.description}
                      </p>
                    )}
                    <AnimatePresence>
                      {showMoreDetails && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden pt-2 mt-2 border-t border-border-subtle grid grid-cols-2 gap-3 text-xs"
                        >
                          <div>
                            <span className="text-[10px] text-text-muted block">
                              {isHindi ? 'इकाई' : 'Unit'}
                            </span>
                            <span className="font-semibold text-text-primary">
                              {selectedVariant?.name || activeItem.unit || 'Standard'}
                            </span>
                          </div>
                          {shopLabel && (
                            <div>
                              <span className="text-[10px] text-text-muted block">
                                {isHindi ? 'दुकान' : 'Sold by'}
                              </span>
                              <span className="font-semibold text-text-primary">{shopLabel}</span>
                            </div>
                          )}
                          {activeItem.stock !== undefined && (
                            <div>
                              <span className="text-[10px] text-text-muted block">
                                {isHindi ? 'उपलब्धता' : 'Availability'}
                              </span>
                              <span className="font-semibold text-accent">
                                {isAvailable ? 'In stock' : 'Out of stock'}
                              </span>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* Why Zypto — Clean minimal icons (no stock photos) */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    {
                      icon: Store,
                      title: isHindi ? 'पास की दुकान' : 'Local shops',
                      desc: isHindi ? 'सीधे आपके पास से' : 'Fresh & nearby',
                    },
                    {
                      icon: Tag,
                      title: isHindi ? 'सही दाम' : 'Fair prices',
                      desc: isHindi ? 'सही बाज़ार मूल्य' : 'No hidden fees',
                    },
                    {
                      icon: ShieldCheck,
                      title: isHindi ? 'भरोसेमंद' : 'Cash on delivery',
                      desc: isHindi ? 'देखकर पैसे दें' : 'Easy & safe',
                    },
                  ].map((b, i) => (
                    <div
                      key={i}
                      className="bg-bg-sub/50 border border-border-subtle rounded-xl p-2.5 flex flex-col items-center text-center gap-1"
                    >
                      <b.icon size={16} className="text-accent" />
                      <span className="text-[11px] font-semibold text-text-primary leading-tight">
                        {b.title}
                      </span>
                      <span className="text-[10px] text-text-muted leading-tight">{b.desc}</span>
                    </div>
                  ))}
                </div>

                {/* Similar Products — Direct Add Wired! */}
                {similarItems.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-border-subtle">
                    <h3 className="text-sm font-bold text-text-primary">
                      {isHindi ? 'मिलते-जुलते सामान' : 'Similar products'}
                    </h3>
                    <div className="flex gap-2.5 overflow-x-auto pb-2 hide-scrollbar -mx-4 px-4">
                      {similarItems.map((sim: FoodItem) => {
                        const simVariant = sim.variants?.[0];
                        const simCartId = `${sim.id}-${simVariant?.id || 'default'}`;
                        const simQty = (cart || [])
                          .filter((c: any) => c.id === sim.id)
                          .reduce((s: number, c: any) => s + c.quantity, 0);
                        return (
                          <div
                            key={sim.id}
                            onClick={() => handleSwitchProduct(sim)}
                            className="w-[132px] shrink-0 bg-bg-card border border-border-subtle rounded-xl p-2 flex flex-col gap-1.5 cursor-pointer hover:shadow-soft transition-shadow"
                          >
                            <div className="aspect-square bg-white rounded-lg p-1.5 flex items-center justify-center relative">
                              <img
                                src={getCardImageUrl(sim.image) || FALLBACK_IMG}
                                alt={sim.name}
                                className="w-full h-full object-contain"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  if (sim.image && e.currentTarget.src !== sim.image) {
                                    e.currentTarget.src = sim.image;
                                  } else {
                                    e.currentTarget.src = FALLBACK_IMG;
                                  }
                                }}
                              />
                              {sim.discountPercentage && sim.discountPercentage > 0 && (
                                <span className="absolute top-0.5 left-0.5 bg-blue-600 text-white text-[8px] font-bold px-1 py-0.5 rounded">
                                  {sim.discountPercentage}%
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-semibold text-text-primary line-clamp-2 leading-tight min-h-[28px]">
                              {sim.name}
                            </p>
                            <span className="text-[10px] text-text-muted truncate">
                              {sim.unit || '1 pc'}
                            </span>
                            <div
                              className="flex items-center justify-between mt-auto pt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-xs font-bold text-text-primary">
                                ₹{sim.price}
                              </span>
                              {simQty > 0 ? (
                                <div className="flex items-center bg-accent text-white rounded-md h-6 overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => updateCartItemQuantity(simCartId, -1)}
                                    className="w-5 h-full flex items-center justify-center active:bg-black/15"
                                    aria-label="Remove one"
                                  >
                                    <Minus size={10} strokeWidth={3} />
                                  </button>
                                  <span className="min-w-[14px] text-center text-[10px] font-bold">
                                    {simQty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartItemQuantity(simCartId, 1)}
                                    className="w-5 h-full flex items-center justify-center active:bg-black/15"
                                    aria-label="Add one"
                                  >
                                    <Plus size={10} strokeWidth={3} />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addToCart(sim, simVariant)}
                                  className="h-6 px-2.5 bg-white text-accent border border-accent/40 text-[10px] font-bold rounded-md uppercase active:scale-95 transition-transform"
                                >
                                  {isHindi ? 'जोड़ें' : 'ADD'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Bottom Add / Stepper Bar */}
            <div
              className="border-t border-border-subtle bg-bg-card px-4 pt-3 flex items-center justify-between gap-3 shrink-0 shadow-[0_-4px_16px_rgba(0,0,0,0.04)]"
              style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-[11px] text-text-muted truncate">
                  {selectedVariant?.name || activeItem.unit || '1 pc'}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold text-text-primary">₹{unitPrice}</span>
                  {mrp && mrp > unitPrice && (
                    <span className="text-xs text-text-muted line-through">₹{mrp}</span>
                  )}
                </div>
                <span className="text-[10px] text-text-muted">
                  {isHindi ? 'सभी कर सहित' : 'Inclusive of all taxes'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {totalItems > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/cart');
                    }}
                    className="h-11 px-3 rounded-xl bg-bg-sub border border-border-subtle text-text-primary text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <ShoppingBag size={14} className="text-accent" />
                    <span>₹{subtotal}</span>
                  </button>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {!isAvailable ? (
                    <span className="h-11 px-5 rounded-xl bg-bg-sub text-text-muted text-xs font-bold flex items-center">
                      {isHindi ? 'स्टॉक खत्म' : 'Out of stock'}
                    </span>
                  ) : currentQty > 0 ? (
                    <motion.div
                      key="modal-stepper"
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      className="h-11 flex items-center bg-accent text-white rounded-xl overflow-hidden shadow-md shadow-accent/20"
                    >
                      <button
                        type="button"
                        onClick={() => handleMainQty(-1)}
                        aria-label="Remove one"
                        className="w-10 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Minus size={16} strokeWidth={2.8} />
                      </button>
                      <motion.span
                        key={currentQty}
                        initial={{ y: -6, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.14 }}
                        className="min-w-[28px] text-center text-sm font-bold"
                      >
                        {currentQty}
                      </motion.span>
                      <button
                        type="button"
                        onClick={() => handleMainQty(1)}
                        aria-label="Add one"
                        className="w-10 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Plus size={16} strokeWidth={2.8} />
                      </button>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="modal-add"
                      type="button"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      whileTap={{ scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      onClick={handleMainAdd}
                      className="h-11 px-6 rounded-xl bg-accent text-white text-sm font-bold shadow-md shadow-accent/25 flex items-center gap-1.5"
                    >
                      <Plus size={16} strokeWidth={2.8} />
                      <span>{isHindi ? 'कार्ट में जोड़ें' : 'Add to cart'}</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>

          {/* Fullscreen Blinkit Zoom Lightbox */}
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
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

export default FoodDetailModal;
