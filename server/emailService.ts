import nodemailer from 'nodemailer';
import { sendShopOwnerWhatsAppUpdate } from './whatsappService.js';

const SITE_URL = (process.env.VITE_APP_HOST_URL || 'https://letszypto.vercel.app').replace(/\/$/, '');
const DEFAULT_SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'letszypto@gmail.com';
const DEFAULT_SENDER_EMAIL = 'letszypto@gmail.com';

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export function getSmtpConfig(): SmtpConfig | null {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || process.env.BREVO_SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.BREVO_SMTP_PASS || '').trim();

  if (!pass) {
    return null;
  }

  const effectiveUser = user || DEFAULT_SENDER_EMAIL;
  const isBrevo = Boolean(process.env.BREVO_SMTP_HOST || process.env.BREVO_SMTP_USER);
  const host = (process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST || (isBrevo ? 'smtp-relay.brevo.com' : 'smtp.gmail.com')).trim();
  const port = parseInt(process.env.SMTP_PORT || process.env.BREVO_SMTP_PORT || (isBrevo ? '587' : '465'), 10);
  const secure = port === 465;
  const from = (process.env.EMAIL_FROM || effectiveUser || DEFAULT_SENDER_EMAIL).trim();

  return { host, port, secure, user: effectiveUser, pass, from };
}

export function isEmailConfigured(): boolean {
  return getSmtpConfig() !== null;
}

export function getConfiguredSenderEmail(): string {
  const cfg = getSmtpConfig();
  return cfg?.from || DEFAULT_SENDER_EMAIL;
}

export function createMailTransporter() {
  const config = getSmtpConfig();
  if (!config) return null;

  return {
    config,
    transporter: nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    }),
  };
}

export interface EmailOrderItem {
  name: string;
  quantity: number;
  price: number;
}

export interface EmailOrderDetails {
  orderId: string;
  customerName: string;
  customerEmail?: string;
  shopEmail?: string;
  shopPhone?: string;
  adminEmail?: string;
  shopName?: string;
  userPhone?: string;
  otp?: string;
  items: EmailOrderItem[];
  subtotal?: number;
  deliveryFee?: number;
  handlingFee?: number;
  smallCartFee?: number;
  proFee?: number;
  donationAmount?: number;
  discount?: number;
  total: number;
  paymentMethod?: string;
  paymentStatus?: string;
  status?: string;
  deliveryAddress: string;
  contactSupport?: string;
  eta?: string;
  cancellationReason?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeEmailList(raw?: string): string[] {
  if (!raw) return [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean && emailRegex.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

function formatMoney(amount: number): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0.00';
  return num.toFixed(2);
}

function getShortId(orderId: string): string {
  return escapeHtml(String(orderId || '').slice(-8).toUpperCase());
}

function getSafeUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${encodeURI(cleanPath)}`;
}

function getInvoiceWrapper(badge: string, badgeColor: string, title: string, bodyContent: string, supportEmail: string) {
  const safeSupport = escapeHtml(supportEmail || DEFAULT_SUPPORT_EMAIL);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f3f4f6;padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="background-color:#ffffff;padding:22px 24px;border-bottom:1px solid #e5e7eb;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="font-size:24px;font-weight:900;font-style:italic;letter-spacing:-0.8px;color:#111827;">Zypto.</span>
                    <div style="font-size:11px;font-weight:600;color:#6b7280;margin-top:2px;">Sherghati &bull; Local Shops Delivery</div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background-color:${badgeColor};color:#ffffff;font-size:10px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;padding:5px 11px;border-radius:999px;">${escapeHtml(badge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:28px 24px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;color:#111827;line-height:1.25;">${escapeHtml(title)}</h1>
              ${bodyContent}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#111827;padding:20px 24px;text-align:center;color:#d1d5db;font-size:12px;line-height:1.6;">
              <div style="margin-bottom:6px;">
                Need help? Email <a href="mailto:${safeSupport}" style="color:#FFDE00;text-decoration:none;font-weight:700;">${safeSupport}</a>
              </div>
              <div style="color:#9ca3af;">
                &copy; ${new Date().getFullYear()} Zypto Sherghati &bull; Connected Nearby Local Shops
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function generateInvoiceBlock(order: EmailOrderDetails, options: { showOtp?: boolean; showCustomerPhone?: boolean } = {}) {
  const items = Array.isArray(order.items) ? order.items : [];
  const calculatedSubtotal = items.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  const subtotal = Number.isFinite(Number(order.subtotal)) ? Number(order.subtotal) : calculatedSubtotal;
  const deliveryFee = Number(order.deliveryFee) || 0;
  const handlingFee = Number(order.handlingFee) || 0;
  const smallCartFee = Number(order.smallCartFee) || 0;
  const proFee = Number(order.proFee) || 0;
  const donationAmount = Number(order.donationAmount) || 0;
  const discount = Number(order.discount) || 0;
  const total = Number.isFinite(Number(order.total)) ? Number(order.total) : subtotal - discount + deliveryFee + handlingFee + smallCartFee + proFee + donationAmount;

  const isPaid = order.paymentStatus === 'paid' || order.status === 'delivered';
  const isCancelled = order.status === 'cancelled';
  const paymentLabel = isCancelled
    ? 'Cancelled'
    : isPaid
      ? 'Paid'
      : `Cash on Delivery (Pay ₹${formatMoney(total)})`;
  const paymentColor = isCancelled ? '#dc2626' : isPaid ? '#0C831F' : '#b45309';

  const itemsHtml = items.map((item) => {
    const qty = Number(item.quantity) || 1;
    const unit = Number(item.price) || 0;
    const lineTotal = unit * qty;
    return `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;font-size:14px;color:#111827;">
          <strong>${qty}&times;</strong> ${escapeHtml(item.name)}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;font-size:13px;color:#6b7280;text-align:right;white-space:nowrap;">
          ₹${formatMoney(unit)}
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;font-size:14px;font-weight:700;color:#111827;text-align:right;white-space:nowrap;">
          ₹${formatMoney(lineTotal)}
        </td>
      </tr>
    `;
  }).join('');

  const feeRow = (label: string, value: number, isDiscount = false) => `
    <tr>
      <td colspan="2" style="padding:5px 0;font-size:13px;color:${isDiscount ? '#0C831F' : '#4b5563'};">${escapeHtml(label)}</td>
      <td style="padding:5px 0;font-size:13px;font-weight:700;color:${isDiscount ? '#0C831F' : '#111827'};text-align:right;white-space:nowrap;">
        ${isDiscount ? '-' : ''}₹${formatMoney(Math.abs(value))}
      </td>
    </tr>
  `;

  const otpHtml = options.showOtp && order.otp ? `
    <div style="background-color:#ecfdf5;border:2px dashed #0C831F;border-radius:12px;padding:14px 16px;text-align:center;margin:18px 0;">
      <div style="font-size:11px;font-weight:800;color:#065f46;text-transform:uppercase;letter-spacing:1.2px;">Delivery OTP</div>
      <div style="font-size:28px;font-weight:900;color:#0C831F;letter-spacing:8px;margin-top:4px;">${escapeHtml(order.otp)}</div>
      <div style="font-size:12px;color:#047857;margin-top:4px;">Share this code with the delivery rider only at handover</div>
    </div>
  ` : '';

  return `
    ${otpHtml}

    <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin:18px 0;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td style="vertical-align:top;padding-bottom:10px;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Order ID</div>
            <div style="font-size:15px;font-weight:800;color:#111827;margin-top:2px;">#${getShortId(order.orderId)}</div>
          </td>
          <td align="right" style="vertical-align:top;padding-bottom:10px;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Payment</div>
            <div style="font-size:13px;font-weight:800;color:${paymentColor};margin-top:2px;">${escapeHtml(paymentLabel)}</div>
          </td>
        </tr>
        ${order.shopName ? `
        <tr>
          <td colspan="2" style="padding:8px 0;border-top:1px solid #e5e7eb;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Shop</div>
            <div style="font-size:14px;font-weight:700;color:#111827;margin-top:2px;">${escapeHtml(order.shopName)}</div>
          </td>
        </tr>` : ''}
        <tr>
          <td colspan="2" style="padding:8px 0;border-top:1px solid #e5e7eb;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Delivery Address</div>
            <div style="font-size:13px;font-weight:600;color:#111827;margin-top:2px;line-height:1.45;">${escapeHtml(order.deliveryAddress)}</div>
          </td>
        </tr>
        ${options.showCustomerPhone && order.userPhone ? `
        <tr>
          <td colspan="2" style="padding:8px 0 0 0;border-top:1px solid #e5e7eb;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Customer Contact</div>
            <div style="font-size:13px;font-weight:700;color:#111827;margin-top:2px;">${escapeHtml(order.customerName)} &bull; ${escapeHtml(order.userPhone)}</div>
          </td>
        </tr>` : ''}
        ${order.eta ? `
        <tr>
          <td colspan="2" style="padding:8px 0 0 0;border-top:1px solid #e5e7eb;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Estimated Arrival</div>
            <div style="font-size:13px;font-weight:800;color:#0C831F;margin-top:2px;">${escapeHtml(order.eta)}</div>
          </td>
        </tr>` : ''}
      </table>
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:8px;">
      <thead>
        <tr>
          <th align="left" style="padding:8px 0;border-bottom:2px solid #111827;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;color:#374151;">Item</th>
          <th align="right" style="padding:8px;border-bottom:2px solid #111827;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;color:#374151;">Price</th>
          <th align="right" style="padding:8px 0;border-bottom:2px solid #111827;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;color:#374151;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
        <tr><td colspan="3" style="height:8px;"></td></tr>
        ${feeRow('Items Total', subtotal)}
        <tr>
          <td colspan="2" style="padding:5px 0;font-size:13px;color:#4b5563;">Delivery Fee</td>
          <td style="padding:5px 0;font-size:13px;font-weight:700;color:${deliveryFee === 0 ? '#0C831F' : '#111827'};text-align:right;">
            ${deliveryFee === 0 ? 'FREE' : `₹${formatMoney(deliveryFee)}`}
          </td>
        </tr>
        ${handlingFee > 0 ? feeRow('Handling Fee', handlingFee) : ''}
        ${smallCartFee > 0 ? feeRow('Small Cart Fee', smallCartFee) : ''}
        ${proFee > 0 ? feeRow('Zypto Pro', proFee) : ''}
        ${donationAmount > 0 ? feeRow('Community Tip', donationAmount) : ''}
        ${discount > 0 ? feeRow('Discount', discount, true) : ''}
        <tr>
          <td colspan="2" style="padding:12px 0 0 0;border-top:2px solid #111827;font-size:16px;font-weight:900;color:#111827;">Grand Total</td>
          <td style="padding:12px 0 0 0;border-top:2px solid #111827;font-size:18px;font-weight:900;color:#0C831F;text-align:right;white-space:nowrap;">₹${formatMoney(total)}</td>
        </tr>
      </tbody>
    </table>
  `;
}

function generateActionButtons(orderId: string) {
  const safeId = encodeURIComponent(String(orderId || ''));
  const trackUrl = getSafeUrl(`/orders/${safeId}`);
  const invoiceUrl = getSafeUrl(`/invoice/${safeId}`);
  return `
    <div style="margin-top:24px;text-align:center;">
      <a href="${trackUrl}" style="display:inline-block;background-color:#0C831F;color:#ffffff;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;padding:12px 22px;border-radius:10px;margin:4px;">Track Order</a>
      <a href="${invoiceUrl}" style="display:inline-block;background-color:#111827;color:#FFDE00;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;padding:12px 22px;border-radius:10px;margin:4px;">View Invoice</a>
    </div>
  `;
}

interface SendResult {
  to: string;
  sent: boolean;
  messageId?: string;
  reason?: string;
}

async function sendEmailWithRetry(to: string, subject: string, html: string, retries = 2): Promise<SendResult> {
  const mailSetup = createMailTransporter();
  if (!mailSetup) {
    console.warn(`[EMAIL SKIPPED] SMTP_USER / SMTP_PASS not set. Would have sent "${subject}" to ${to}`);
    return { to, sent: false, reason: 'Gmail SMTP password (SMTP_PASS) is not set in server environment variables' };
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const info = await mailSetup.transporter.sendMail({
        from: `"Zypto" <${mailSetup.config.from}>`,
        replyTo: mailSetup.config.from,
        to,
        subject,
        html,
        headers: {
          'X-Entity-Ref-ID': `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      });
      console.log(`[EMAIL SENT] From: ${mailSetup.config.from} -> To: ${to} | Subject: ${subject} | ID: ${info.messageId}`);
      return { to, sent: true, messageId: info.messageId };
    } catch (error: any) {
      console.error(`[EMAIL FAILED] To: ${to} (Attempt ${attempt}/${retries}):`, error?.message || error);
      if (attempt === retries) {
        return { to, sent: false, reason: error?.message || 'Failed to send email' };
      }
      await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  return { to, sent: false, reason: 'Unknown error' };
}

export const sendTestSystemEmail = async (toEmail: string) => {
  const recipients = sanitizeEmailList(toEmail);
  if (recipients.length === 0) {
    return [{ to: toEmail, sent: false, reason: 'Enter a valid recipient email address' }];
  }
  const html = getInvoiceWrapper(
    'Gmail Connected',
    '#0C831F',
    'Zypto Order Email Test Successful',
    `
      <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
        This test confirms that order confirmations, shop alerts, and delivery status updates are connected and sending from <strong>${escapeHtml(getConfiguredSenderEmail())}</strong>.
      </p>
    `,
    DEFAULT_SUPPORT_EMAIL
  );
  return Promise.all(
    recipients.map((addr) =>
      sendEmailWithRetry(addr, 'Zypto Gmail Connection Test — Working!', html, 1)
    )
  );
};

async function sendRoleEmails(
  order: EmailOrderDetails,
  opts: {
    badge: string;
    badgeColor: string;
    customerSubject: string;
    customerTitle: string;
    customerIntro: string;
    showOtpToCustomer?: boolean;
    shopSubject: string;
    shopTitle: string;
    shopIntro: string;
    adminSubject: string;
    adminTitle: string;
    adminIntro: string;
  }
) {
  const supportEmail = order.contactSupport || DEFAULT_SUPPORT_EMAIL;
  const results: SendResult[] = [];
  const sentTo = new Set<string>();

  const dispatch = async (addresses: string[], subject: string, html: string) => {
    for (const addr of addresses) {
      if (sentTo.has(addr)) continue;
      sentTo.add(addr);
      results.push(await sendEmailWithRetry(addr, subject, html));
    }
  };

  // 1. Customer email
  const customerRecipients = sanitizeEmailList(order.customerEmail);
  if (customerRecipients.length > 0) {
    const html = getInvoiceWrapper(
      opts.badge,
      opts.badgeColor,
      opts.customerTitle,
      `
        <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
          Hi <strong>${escapeHtml(order.customerName || 'Customer')}</strong>, ${opts.customerIntro}
        </p>
        ${generateInvoiceBlock(order, { showOtp: opts.showOtpToCustomer })}
        ${generateActionButtons(order.orderId)}
      `,
      supportEmail
    );
    await dispatch(customerRecipients, opts.customerSubject, html);
  }

  // 2. Assigned shop email ONLY (never broadcast to all shops)
  const shopRecipients = sanitizeEmailList(order.shopEmail);
  if (shopRecipients.length > 0) {
    const shopHtml = getInvoiceWrapper(
      'Shop Order',
      '#2563eb',
      opts.shopTitle,
      `
        <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
          Hi <strong>${escapeHtml(order.shopName || 'Shop Partner')}</strong>, ${opts.shopIntro}
        </p>
        ${generateInvoiceBlock(order, { showCustomerPhone: true })}
        ${generateActionButtons(order.orderId)}
      `,
      supportEmail
    );
    await dispatch(shopRecipients, opts.shopSubject, shopHtml);
  }

  // 3. Admin email (also notifies letszypto@gmail.com if ADMIN_EMAIL / adminEmail is set)
  const adminRecipients = sanitizeEmailList(order.adminEmail || process.env.ADMIN_EMAIL || DEFAULT_SENDER_EMAIL);
  if (adminRecipients.length > 0) {
    const adminHtml = getInvoiceWrapper(
      'Admin Alert',
      '#111827',
      opts.adminTitle,
      `
        <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
          ${opts.adminIntro}
        </p>
        ${generateInvoiceBlock(order, { showCustomerPhone: true })}
        ${generateActionButtons(order.orderId)}
      `,
      supportEmail
    );
    await dispatch(adminRecipients, opts.adminSubject, adminHtml);
  }

  // 4. WhatsApp notification strictly to the assigned Shop Owner number only (never customer)
  const waResult = await sendShopOwnerWhatsAppUpdate(order, opts.shopTitle).catch(() => null);
  if (waResult) {
    results.push({
      to: `whatsapp:${waResult.recipient}`,
      sent: waResult.sent,
      reason: waResult.reason,
    });
  }

  return results;
}

export const sendOrderConfirmation = async (order: EmailOrderDetails) => {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  const shopLabel = escapeHtml(order.shopName || 'your nearby partner shop');
  return sendRoleEmails({ ...order, status: 'pending' }, {
    badge: 'Confirmed',
    badgeColor: '#0C831F',
    customerSubject: `Zypto Order #${shortId} Confirmed — Invoice Inside`,
    customerTitle: 'Order Confirmed!',
    customerIntro: `your order has been sent to <strong>${shopLabel}</strong> and is being prepared now.`,
    showOtpToCustomer: true,
    shopSubject: `[NEW ORDER] #${shortId} for ${order.shopName || 'Your Shop'}`,
    shopTitle: 'New Order Assigned to Your Shop',
    shopIntro: `a new order from <strong>${escapeHtml(order.customerName)}</strong> is assigned to your shop. Please pack the items for our delivery rider.`,
    adminSubject: `[ADMIN] New Zypto Order #${shortId} (${order.shopName || 'Shop'})`,
    adminTitle: `New Order #${shortId}`,
    adminIntro: `Order placed by <strong>${escapeHtml(order.customerName)}</strong> from <strong>${shopLabel}</strong>.`,
  });
};

export const sendPackedEmail = async (order: EmailOrderDetails) => {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: 'packed' }, {
    badge: 'Packed',
    badgeColor: '#0284c7',
    customerSubject: `Zypto Order #${shortId} is Packed & Ready`,
    customerTitle: 'Your Order is Packed!',
    customerIntro: 'your items are packed and waiting for the delivery rider to pick up.',
    showOtpToCustomer: true,
    shopSubject: `[PACKED] Order #${shortId} Ready for Pickup`,
    shopTitle: 'Order Marked as Packed',
    shopIntro: 'please keep this package ready at the counter for the delivery partner.',
    adminSubject: `[ADMIN] Order #${shortId} Packed`,
    adminTitle: `Order #${shortId} Packed`,
    adminIntro: `Order #${shortId} from <strong>${escapeHtml(order.shopName || 'Partner Shop')}</strong> is ready for pickup.`,
  });
};

export const sendOutForDeliveryEmail = async (order: EmailOrderDetails) => {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: 'out-for-delivery' }, {
    badge: 'On The Way',
    badgeColor: '#d97706',
    customerSubject: `Zypto Order #${shortId} is Out for Delivery`,
    customerTitle: 'Rider is On the Way!',
    customerIntro: 'your order has been picked up and is heading to your doorstep now.',
    showOtpToCustomer: true,
    shopSubject: `[PICKED UP] Order #${shortId} Out for Delivery`,
    shopTitle: 'Order Picked Up by Rider',
    shopIntro: `order #${shortId} has been handed over to the delivery partner.`,
    adminSubject: `[ADMIN] Order #${shortId} Out for Delivery`,
    adminTitle: `Order #${shortId} Out for Delivery`,
    adminIntro: `Delivery partner is delivering order #${shortId} to <strong>${escapeHtml(order.customerName)}</strong>.`,
  });
};

export const sendDeliveredEmail = async (order: EmailOrderDetails) => {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: 'delivered', paymentStatus: 'paid' }, {
    badge: 'Delivered',
    badgeColor: '#0C831F',
    customerSubject: `Zypto Order #${shortId} Delivered — Final Invoice`,
    customerTitle: 'Delivered! Thank You',
    customerIntro: 'your order has been delivered. Here is your final receipt.',
    shopSubject: `[DELIVERED] Order #${shortId} Completed`,
    shopTitle: 'Order Delivered Successfully',
    shopIntro: `order #${shortId} has been delivered to the customer.`,
    adminSubject: `[ADMIN] Order #${shortId} Delivered`,
    adminTitle: `Order #${shortId} Delivered`,
    adminIntro: `Order #${shortId} for <strong>${escapeHtml(order.customerName)}</strong> is complete.`,
  });
};

export const sendCancelledEmail = async (order: EmailOrderDetails) => {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  const reasonText = order.cancellationReason
    ? ` Reason: <strong>${escapeHtml(order.cancellationReason)}</strong>.`
    : '';
  return sendRoleEmails({ ...order, status: 'cancelled' }, {
    badge: 'Cancelled',
    badgeColor: '#dc2626',
    customerSubject: `Zypto Order #${shortId} Cancelled`,
    customerTitle: 'Order Cancelled',
    customerIntro: `your order has been cancelled.${reasonText}`,
    shopSubject: `[CANCELLED] Order #${shortId}`,
    shopTitle: 'Order Cancelled',
    shopIntro: `order #${shortId} has been cancelled.${reasonText}`,
    adminSubject: `[ADMIN] Order #${shortId} Cancelled`,
    adminTitle: `Order #${shortId} Cancelled`,
    adminIntro: `Order #${shortId} for <strong>${escapeHtml(order.customerName)}</strong> was cancelled.${reasonText}`,
  });
};
