import { ShopSettings } from '../types';

export interface BillCalculationInput {
  subtotal: number;
  discount?: number;
  hasPro?: boolean;
  isProAdded?: boolean;
  donationAmount?: number;
  paymentMethod?: 'COD' | 'UPI';
  shopSettings?: ShopSettings | null;
}

export interface BillBreakdown {
  subtotal: number;
  discount: number;
  deliveryFeeConfig: number;
  deliveryThreshold: number;
  deliveryFee: number;
  handlingFee: number;
  platformFee: number;
  packagingFee: number;
  surgeFee: number;
  rainFee: number;
  convenienceFee: number;
  codCharge: number;
  taxPercentage: number;
  taxAmount: number;
  smallCartFee: number;
  proFee: number;
  donationAmount: number;
  minOrderAmount: number;
  total: number;
}

const nonNegative = (value: unknown, fallback = 0): number => {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Single source of truth for Cart, Checkout, and Order totals so every single
 * fee configured in Admin Panel applies accurately and totals can never go negative.
 */
export function calculateOrderBill({
  subtotal,
  discount = 0,
  hasPro = false,
  isProAdded = false,
  donationAmount = 0,
  paymentMethod = 'COD',
  shopSettings,
}: BillCalculationInput): BillBreakdown {
  const safeSubtotal = round2(nonNegative(subtotal, 0));
  // Never allow coupon discount to exceed item subtotal (prevents negative bill totals)
  const safeDiscount = round2(Math.min(nonNegative(discount, 0), safeSubtotal));
  const safeDonation = round2(nonNegative(donationAmount, 0));

  const deliveryFeeConfig = nonNegative(shopSettings?.deliveryFee, 15);
  const deliveryThreshold = nonNegative(shopSettings?.deliveryFeeThreshold, 150);
  const handlingFee = nonNegative(shopSettings?.handlingFee, 5);
  const platformFee = nonNegative(shopSettings?.platformFee, 0);
  const packagingFee = nonNegative(shopSettings?.packagingFee, 0);
  const surgeFee = nonNegative(shopSettings?.surgeFee, 0);
  const rainFee = nonNegative(shopSettings?.rainFee, 0);
  const convenienceFee = nonNegative(shopSettings?.convenienceFee, 0);
  const codCharge = paymentMethod === 'COD' ? nonNegative(shopSettings?.codCharge, 0) : 0;
  const taxPercentage = nonNegative(shopSettings?.taxPercentage, 0);
  const minOrderAmount = nonNegative(shopSettings?.minOrderAmount, 0);

  const proActive = hasPro || isProAdded;
  const proFee = isProAdded && !hasPro ? 49 : 0;

  const isFreeDelivery =
    proActive || (deliveryThreshold > 0 && safeSubtotal >= deliveryThreshold);
  const deliveryFee = isFreeDelivery ? 0 : deliveryFeeConfig;

  const smallCartFee = 0;

  const taxableBase = Math.max(0, safeSubtotal - safeDiscount);
  const taxAmount = taxPercentage > 0 ? round2((taxableBase * taxPercentage) / 100) : 0;

  const total = round2(
    Math.max(
      0,
      safeSubtotal -
        safeDiscount +
        deliveryFee +
        handlingFee +
        platformFee +
        packagingFee +
        surgeFee +
        rainFee +
        convenienceFee +
        codCharge +
        taxAmount +
        smallCartFee +
        proFee +
        safeDonation
    )
  );

  return {
    subtotal: safeSubtotal,
    discount: safeDiscount,
    deliveryFeeConfig,
    deliveryThreshold,
    deliveryFee,
    handlingFee,
    platformFee,
    packagingFee,
    surgeFee,
    rainFee,
    convenienceFee,
    codCharge,
    taxPercentage,
    taxAmount,
    smallCartFee,
    proFee,
    donationAmount: safeDonation,
    minOrderAmount,
    total,
  };
}
