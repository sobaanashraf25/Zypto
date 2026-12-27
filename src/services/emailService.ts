/// <reference types="vite/client" />
import axios from 'axios';
import { Order } from '../types';
import { getApiBaseUrl } from '../config';

function buildOrderEmailPayload(
  order: Order,
  customerEmail: string,
  status: string,
  adminEmail?: string,
  shopEmail?: string
) {
  const items = order.items.map((i) => ({
    name: i.name + (i.selectedVariant ? ` (${i.selectedVariant.name})` : ''),
    quantity: i.quantity,
    price: i.selectedVariant?.price || i.price,
  }));

  return {
    orderId: order.id,
    customerName: order.userName || 'Customer',
    customerEmail,
    shopEmail: shopEmail ?? (order as any).shopEmail ?? '',
    adminEmail: adminEmail ?? (order as any).adminEmail ?? '',
    shopName: order.shopName || 'Zypto Partner Shop',
    userPhone: order.userPhone || '',
    otp: order.otp || '',
    items,
    subtotal: Number(order.subtotal) || 0,
    deliveryFee: Number(order.deliveryFee) || 0,
    handlingFee: Number(order.handlingFee) || 0,
    smallCartFee: Number(order.smallCartFee) || 0,
    proFee: Number((order as any).proFee) || 0,
    donationAmount: Number(order.donationAmount) || 0,
    discount: Number(order.discount) || 0,
    total: Number(order.total) || 0,
    paymentMethod: order.paymentMethod || 'COD',
    paymentStatus: order.paymentStatus || 'pending',
    status,
    deliveryAddress: order.address || '',
    contactSupport: 'ashrafsobaan@gmail.com',
  };
}

function getEndpointForStatus(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized === 'packed') return '/api/email/order-packed';
  if (normalized.includes('delivery')) return '/api/email/out-for-delivery';
  if (normalized === 'delivered') return '/api/email/delivered';
  if (normalized === 'cancelled') return '/api/email/cancelled';
  return '/api/email/order-confirmed';
}

export const sendOrderEmail = async ({
  to,
  orderId,
  name,
  address,
  items,
  total,
  status,
  shopEmail,
  adminEmail,
  shopName,
  userPhone,
  otp,
  subtotal,
  deliveryFee,
  handlingFee,
  smallCartFee,
  proFee,
  donationAmount,
  discount,
  paymentMethod,
  paymentStatus,
}: any) => {
  try {
    const baseUrl = getApiBaseUrl();
    const payload = {
      orderId,
      customerName: name,
      customerEmail: to,
      shopEmail,
      adminEmail,
      shopName,
      userPhone,
      otp,
      items,
      subtotal,
      deliveryFee,
      handlingFee,
      smallCartFee,
      proFee,
      donationAmount,
      discount,
      total,
      paymentMethod,
      paymentStatus,
      status,
      deliveryAddress: address,
      contactSupport: 'ashrafsobaan@gmail.com',
    };

    const endpoint = getEndpointForStatus(status || 'placed');
    const res = await axios.post(`${baseUrl}${endpoint}`, payload);
    return res.data;
  } catch (error: any) {
    console.error('Email API Error:', error?.message || error);
    throw error;
  }
};

export const sendOrderUpdateEmail = async (
  userEmail: string,
  order: Order,
  status: string,
  _shopName: string,
  _logoUrl?: string
) => {
  if (!userEmail) return;

  const allowedStatuses = ['placed', 'packed', 'out-for-delivery', 'cancelled', 'delivered'];
  if (!allowedStatuses.includes(status.toLowerCase())) {
    return;
  }

  const baseUrl = getApiBaseUrl();
  const payload = buildOrderEmailPayload(order, userEmail, status);
  const endpoint = getEndpointForStatus(status);
  const res = await axios.post(`${baseUrl}${endpoint}`, payload);
  return res.data;
};

export const sendAdminOrderNotification = async (
  _recipientEmail: string,
  _order: Order,
  _shopName: string,
  _recipientRole: 'admin' | 'shop',
  _logoUrl?: string
) => {
  // Deprecated: Checkout uses sendNewOrderEmails to notify customer, assigned shop, and admin together.
  return;
};

export const sendNewOrderEmails = async (
  customerEmail: string,
  adminEmail: string,
  shopEmail: string,
  order: Order
) => {
  const baseUrl = getApiBaseUrl();
  const payload = buildOrderEmailPayload(order, customerEmail, 'placed', adminEmail, shopEmail);
  const res = await axios.post(`${baseUrl}/api/email/order-confirmed`, payload);
  return res.data;
};