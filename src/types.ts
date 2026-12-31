export type UserRole = 'user' | 'admin' | 'delivery' | 'shop';

export interface UserProfile {
  uid: string;
  name?: string;
  email?: string;
  photoURL?: string;
  phone: string;
  role: UserRole;
  shopId?: string; // For shop managers
  address?: string;
  favorites?: string[];
  usedCoupons?: string[];
  rewards?: string[];
  subscription?: {
    active: boolean;
    expiryDate: string;
    type: 'GOLD';
  };
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  image: string;
  subCategories?: SubCategory[];
}

export interface SubCategory {
  id: string;
  name: string;
  image: string;
  categoryId: string;
}

export interface FoodVariant {
  id: string;
  name: string; // e.g. "Half Plate", "Full Plate"
  price: number;
  mrp?: number;
  discountPercentage?: number;
}

export interface Review {
  id: string;
  productId: string;
  itemName: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  rating: number; // Product rating
  deliveryRating?: number; // Delivery rating
  comment: string;
  orderId?: string;
  createdAt: string;
}

export interface FoodExtra {
  id: string;
  name: string;
  price: number;
}

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  discountPercentage?: number; // e.g. 10 for 10% off
  rating: number;
  categoryId: string;
  subCategoryId?: string;
  image: string;
  images?: string[];
  isFeatured?: boolean;
  isBestSeller?: boolean;
  available?: boolean;
  stock: number; // For inventory logic
  unit: string; // e.g. "500g", "1 kg", "250 ml"
  shopId?: string; // Owner shop
  shopIds?: string[];
  variants?: FoodVariant[];
}

export interface Shop {
  id: string;
  name: string;
  image: string;
  address: string;
  phone: string;
  email?: string;
  username?: string;
  password?: string;
  rating: number;
  isOpen: boolean;
  preparationTime: string;
  deliveryRadius: number;
  active: boolean;
  activeSessionId?: string;
  createdAt: string;
  location?: { lat: number; lng: number };
  earnings?: {
    today: number;
    total: number;
    pendingPayout: number;
  };
}

export interface CartItem extends FoodItem {
  quantity: number;
  selectedVariant?: FoodVariant;
  selectedExtras?: FoodExtra[];
  specialInstructions?: string;
}

export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'packed' | 'at-store' | 'out-for-delivery' | 'delivered' | 'cancelled' | 'declined';

export interface Banner {
  id: string;
  image: string;
  title: string;
  subtitle?: string;
  link?: string;
  active: boolean;
  type?: 'banner' | 'gif';
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrder: number;
  maxUsage: number;
  usedCount: number;
  usedBy?: string[]; // Track UIDs of users who used it
  expiryDate: string;
  active: boolean;
}

export interface ShopSettings {
  isOpen: boolean;
  preparationTime: string;
  deliveryRadius: number; // in km
  shopAddress: string;
  shopPhone: string;
  contactEmail?: string;
  shopName?: string;
  logoImage?: string;
  appNotice?: string;
  maintenanceMode?: boolean;
  enableDonation?: boolean;
  primaryColor?: string; // Hex code
  accentColor?: string;
  autoCloseEnabled?: boolean;
  openTime?: string;
  closeTime?: string; // e.g. "22:00"
  closedMessage?: string; // Custom message when shop is closed
  deliveryFee?: number;
  minOrderAmount?: number;
  deliveryFeeThreshold?: number; // Min order for free delivery
  baseDeliveryFee?: number;
  handlingFee?: number;
  platformFee?: number;
  packagingFee?: number;
  surgeFee?: number;
  rainFee?: number;
  convenienceFee?: number;
  codCharge?: number;
  taxPercentage?: number;
  supportPhone?: string;
  supportAlternativePhone?: string;
  supportPrecodedMessages?: string[];
  howToLink?: string; // URL to a tutorial video or page
  adminEmail?: string; // Email for shop notifications
  emailNotificationsEnabled?: boolean;
  email?: string; // Shop's notification email
  pageTutorials?: Record<string, string>; // Maps page path/name to a video/gif URL
  cloudinaryCloudName?: string; 
  cloudinaryUploadPreset?: string;
  donations?: { id: string; name: string; amount: number; message?: string; date: string }[];
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  userEmail?: string; // For email notifications
  shopEmail?: string;
  shopPhone?: string;
  adminEmail?: string;
  items: CartItem[];
  total: number;
  subtotal: number;
  discount?: number;
  deliveryFee: number;
  handlingFee: number;
  smallCartFee: number;
  platformFee?: number;
  packagingFee?: number;
  surgeFee?: number;
  rainFee?: number;
  convenienceFee?: number;
  codCharge?: number;
  taxPercentage?: number;
  taxAmount?: number;
  proFee?: number;
  stockRestored?: boolean;
  donationAmount?: number;
  couponCode?: string;
  shopId: string;
  shopName?: string;
  shopLocation?: { lat: number; lng: number };
  userLocation?: { lat: number; lng: number };
  status: OrderStatus;
  paymentMethod: 'COD' | 'UPI';
  paymentId?: string | null;
  paymentStatus?: 'pending' | 'pending_verification' | 'paid' | 'failed';
  upiRefId?: string;
  upiOrderId?: string;
  address: string;
  otp: string;
  deliveryPartnerId?: string;
  deliveryPartnerAuthUid?: string;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  deliveryPartnerVehicleName?: string;
  deliveryPartnerVehicleNumber?: string;
  driverLocation?: { lat: number; lng: number };
  createdAt: string;
  updatedAt: string;
  distance: number;
}

export interface DeliveryTracking {
  orderId: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface DeliveryPartner {
  id: string;
  uid?: string; // Linked user record
  authUid?: string; // Linked user auth session record
  name: string;
  phone: string;
  password?: string;
  active: boolean;
  isAvailable?: boolean;
  vehicleName?: string;
  vehicleNumber?: string;
  currentLocation?: { lat: number; lng: number };
  lastLocationUpdate?: string;
  lastLogin?: string;
  sessionId?: string;
  createdAt: string;
}
