var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_vite = require("vite");
var import_path = __toESM(require("path"), 1);
var import_url = require("url");
var import_dotenv = __toESM(require("dotenv"), 1);
var import_app = require("firebase/app");
var import_firestore = require("firebase/firestore");
var import_axios = __toESM(require("axios"), 1);
var import_fs = require("fs");
var import_cors = __toESM(require("cors"), 1);

// server/emailService.ts
var import_nodemailer = __toESM(require("nodemailer"), 1);
var SITE_URL = (process.env.VITE_APP_HOST_URL || "https://zyptosherghati.netlify.app").replace(/\/$/, "");
var DEFAULT_SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "ashrafsobaan@gmail.com";
function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.BREVO_SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || process.env.BREVO_SMTP_PASS || "").trim();
  if (!user || !pass) {
    return null;
  }
  const isBrevo = Boolean(process.env.BREVO_SMTP_HOST || process.env.BREVO_SMTP_USER);
  const host = (process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST || (isBrevo ? "smtp-relay.brevo.com" : "smtp.gmail.com")).trim();
  const port = parseInt(process.env.SMTP_PORT || process.env.BREVO_SMTP_PORT || (isBrevo ? "587" : "465"), 10);
  const secure = port === 465;
  const from = (process.env.EMAIL_FROM || user).trim();
  return { host, port, secure, user, pass, from };
}
function isEmailConfigured() {
  return getSmtpConfig() !== null;
}
function createMailTransporter() {
  const config = getSmtpConfig();
  if (!config) return null;
  return {
    config,
    transporter: import_nodemailer.default.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass
      }
    })
  };
}
function escapeHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizeEmailList(raw) {
  if (!raw) return [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const part of raw.split(",")) {
    const clean = part.trim().toLowerCase();
    if (clean && emailRegex.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}
function formatMoney(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "0.00";
  return num.toFixed(2);
}
function getShortId(orderId) {
  return escapeHtml(String(orderId || "").slice(-8).toUpperCase());
}
function getSafeUrl(path2) {
  const cleanPath = path2.startsWith("/") ? path2 : `/${path2}`;
  return `${SITE_URL}${encodeURI(cleanPath)}`;
}
function getInvoiceWrapper(badge, badgeColor, title, bodyContent, supportEmail) {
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
                &copy; ${(/* @__PURE__ */ new Date()).getFullYear()} Zypto Sherghati &bull; Connected Nearby Local Shops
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
function generateInvoiceBlock(order, options = {}) {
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
  const isPaid = order.paymentStatus === "paid" || order.status === "delivered";
  const isCancelled = order.status === "cancelled";
  const paymentLabel = isCancelled ? "Cancelled" : isPaid ? "Paid" : `Cash on Delivery (Pay \u20B9${formatMoney(total)})`;
  const paymentColor = isCancelled ? "#dc2626" : isPaid ? "#0C831F" : "#b45309";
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
          \u20B9${formatMoney(unit)}
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;font-size:14px;font-weight:700;color:#111827;text-align:right;white-space:nowrap;">
          \u20B9${formatMoney(lineTotal)}
        </td>
      </tr>
    `;
  }).join("");
  const feeRow = (label, value, isDiscount = false) => `
    <tr>
      <td colspan="2" style="padding:5px 0;font-size:13px;color:${isDiscount ? "#0C831F" : "#4b5563"};">${escapeHtml(label)}</td>
      <td style="padding:5px 0;font-size:13px;font-weight:700;color:${isDiscount ? "#0C831F" : "#111827"};text-align:right;white-space:nowrap;">
        ${isDiscount ? "-" : ""}\u20B9${formatMoney(Math.abs(value))}
      </td>
    </tr>
  `;
  const otpHtml = options.showOtp && order.otp ? `
    <div style="background-color:#ecfdf5;border:2px dashed #0C831F;border-radius:12px;padding:14px 16px;text-align:center;margin:18px 0;">
      <div style="font-size:11px;font-weight:800;color:#065f46;text-transform:uppercase;letter-spacing:1.2px;">Delivery OTP</div>
      <div style="font-size:28px;font-weight:900;color:#0C831F;letter-spacing:8px;margin-top:4px;">${escapeHtml(order.otp)}</div>
      <div style="font-size:12px;color:#047857;margin-top:4px;">Share this code with the delivery rider only at handover</div>
    </div>
  ` : "";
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
        </tr>` : ""}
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
        </tr>` : ""}
        ${order.eta ? `
        <tr>
          <td colspan="2" style="padding:8px 0 0 0;border-top:1px solid #e5e7eb;">
            <div style="font-size:10px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Estimated Arrival</div>
            <div style="font-size:13px;font-weight:800;color:#0C831F;margin-top:2px;">${escapeHtml(order.eta)}</div>
          </td>
        </tr>` : ""}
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
        ${feeRow("Items Total", subtotal)}
        <tr>
          <td colspan="2" style="padding:5px 0;font-size:13px;color:#4b5563;">Delivery Fee</td>
          <td style="padding:5px 0;font-size:13px;font-weight:700;color:${deliveryFee === 0 ? "#0C831F" : "#111827"};text-align:right;">
            ${deliveryFee === 0 ? "FREE" : `\u20B9${formatMoney(deliveryFee)}`}
          </td>
        </tr>
        ${handlingFee > 0 ? feeRow("Handling Fee", handlingFee) : ""}
        ${smallCartFee > 0 ? feeRow("Small Cart Fee", smallCartFee) : ""}
        ${proFee > 0 ? feeRow("Zypto Pro", proFee) : ""}
        ${donationAmount > 0 ? feeRow("Community Tip", donationAmount) : ""}
        ${discount > 0 ? feeRow("Discount", discount, true) : ""}
        <tr>
          <td colspan="2" style="padding:12px 0 0 0;border-top:2px solid #111827;font-size:16px;font-weight:900;color:#111827;">Grand Total</td>
          <td style="padding:12px 0 0 0;border-top:2px solid #111827;font-size:18px;font-weight:900;color:#0C831F;text-align:right;white-space:nowrap;">\u20B9${formatMoney(total)}</td>
        </tr>
      </tbody>
    </table>
  `;
}
function generateActionButtons(orderId) {
  const safeId = encodeURIComponent(String(orderId || ""));
  const trackUrl = getSafeUrl(`/orders/${safeId}`);
  const invoiceUrl = getSafeUrl(`/invoice/${safeId}`);
  return `
    <div style="margin-top:24px;text-align:center;">
      <a href="${trackUrl}" style="display:inline-block;background-color:#0C831F;color:#ffffff;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;padding:12px 22px;border-radius:10px;margin:4px;">Track Order</a>
      <a href="${invoiceUrl}" style="display:inline-block;background-color:#111827;color:#FFDE00;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;padding:12px 22px;border-radius:10px;margin:4px;">View Invoice</a>
    </div>
  `;
}
async function sendEmailWithRetry(to, subject, html, retries = 2) {
  const mailSetup = createMailTransporter();
  if (!mailSetup) {
    console.warn(`[EMAIL SKIPPED] SMTP_USER / SMTP_PASS not set. Would have sent "${subject}" to ${to}`);
    return { to, sent: false, reason: "SMTP_USER and SMTP_PASS are not configured on the server" };
  }
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const info = await mailSetup.transporter.sendMail({
        from: `"Zypto Sherghati" <${mailSetup.config.from}>`,
        to,
        subject,
        html,
        headers: {
          "X-Entity-Ref-ID": `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        }
      });
      console.log(`[EMAIL SENT] To: ${to} | Subject: ${subject} | ID: ${info.messageId}`);
      return { to, sent: true, messageId: info.messageId };
    } catch (error) {
      console.error(`[EMAIL FAILED] To: ${to} (Attempt ${attempt}/${retries}):`, error?.message || error);
      if (attempt === retries) {
        return { to, sent: false, reason: error?.message || "Failed to send email" };
      }
      await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  return { to, sent: false, reason: "Unknown error" };
}
async function sendRoleEmails(order, opts) {
  const supportEmail = order.contactSupport || DEFAULT_SUPPORT_EMAIL;
  const results = [];
  const sentTo = /* @__PURE__ */ new Set();
  const dispatch = async (addresses, subject, html) => {
    for (const addr of addresses) {
      if (sentTo.has(addr)) continue;
      sentTo.add(addr);
      results.push(await sendEmailWithRetry(addr, subject, html));
    }
  };
  const customerRecipients = sanitizeEmailList(order.customerEmail);
  if (customerRecipients.length > 0) {
    const html = getInvoiceWrapper(
      opts.badge,
      opts.badgeColor,
      opts.customerTitle,
      `
        <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
          Hi <strong>${escapeHtml(order.customerName || "Customer")}</strong>, ${opts.customerIntro}
        </p>
        ${generateInvoiceBlock(order, { showOtp: opts.showOtpToCustomer })}
        ${generateActionButtons(order.orderId)}
      `,
      supportEmail
    );
    await dispatch(customerRecipients, opts.customerSubject, html);
  }
  const shopRecipients = sanitizeEmailList(order.shopEmail);
  if (shopRecipients.length > 0) {
    const shopHtml = getInvoiceWrapper(
      "Shop Order",
      "#2563eb",
      opts.shopTitle,
      `
        <p style="margin:0 0 12px 0;font-size:15px;color:#374151;line-height:1.5;">
          Hi <strong>${escapeHtml(order.shopName || "Shop Partner")}</strong>, ${opts.shopIntro}
        </p>
        ${generateInvoiceBlock(order, { showCustomerPhone: true })}
        ${generateActionButtons(order.orderId)}
      `,
      supportEmail
    );
    await dispatch(shopRecipients, opts.shopSubject, shopHtml);
  }
  const adminRecipients = sanitizeEmailList(order.adminEmail || process.env.ADMIN_EMAIL);
  if (adminRecipients.length > 0) {
    const adminHtml = getInvoiceWrapper(
      "Admin Alert",
      "#111827",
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
  return results;
}
var sendOrderConfirmation = async (order) => {
  const shortId = String(order.orderId || "").slice(-8).toUpperCase();
  const shopLabel = escapeHtml(order.shopName || "your nearby partner shop");
  return sendRoleEmails({ ...order, status: "pending" }, {
    badge: "Confirmed",
    badgeColor: "#0C831F",
    customerSubject: `Zypto Order #${shortId} Confirmed \u2014 Invoice Inside`,
    customerTitle: "Order Confirmed!",
    customerIntro: `your order has been sent to <strong>${shopLabel}</strong> and is being prepared now.`,
    showOtpToCustomer: true,
    shopSubject: `[NEW ORDER] #${shortId} for ${order.shopName || "Your Shop"}`,
    shopTitle: "New Order Assigned to Your Shop",
    shopIntro: `a new order from <strong>${escapeHtml(order.customerName)}</strong> is assigned to your shop. Please pack the items for our delivery rider.`,
    adminSubject: `[ADMIN] New Zypto Order #${shortId} (${order.shopName || "Shop"})`,
    adminTitle: `New Order #${shortId}`,
    adminIntro: `Order placed by <strong>${escapeHtml(order.customerName)}</strong> from <strong>${shopLabel}</strong>.`
  });
};
var sendPackedEmail = async (order) => {
  const shortId = String(order.orderId || "").slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: "packed" }, {
    badge: "Packed",
    badgeColor: "#0284c7",
    customerSubject: `Zypto Order #${shortId} is Packed & Ready`,
    customerTitle: "Your Order is Packed!",
    customerIntro: "your items are packed and waiting for the delivery rider to pick up.",
    showOtpToCustomer: true,
    shopSubject: `[PACKED] Order #${shortId} Ready for Pickup`,
    shopTitle: "Order Marked as Packed",
    shopIntro: "please keep this package ready at the counter for the delivery partner.",
    adminSubject: `[ADMIN] Order #${shortId} Packed`,
    adminTitle: `Order #${shortId} Packed`,
    adminIntro: `Order #${shortId} from <strong>${escapeHtml(order.shopName || "Partner Shop")}</strong> is ready for pickup.`
  });
};
var sendOutForDeliveryEmail = async (order) => {
  const shortId = String(order.orderId || "").slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: "out-for-delivery" }, {
    badge: "On The Way",
    badgeColor: "#d97706",
    customerSubject: `Zypto Order #${shortId} is Out for Delivery`,
    customerTitle: "Rider is On the Way!",
    customerIntro: "your order has been picked up and is heading to your doorstep now.",
    showOtpToCustomer: true,
    shopSubject: `[PICKED UP] Order #${shortId} Out for Delivery`,
    shopTitle: "Order Picked Up by Rider",
    shopIntro: `order #${shortId} has been handed over to the delivery partner.`,
    adminSubject: `[ADMIN] Order #${shortId} Out for Delivery`,
    adminTitle: `Order #${shortId} Out for Delivery`,
    adminIntro: `Delivery partner is delivering order #${shortId} to <strong>${escapeHtml(order.customerName)}</strong>.`
  });
};
var sendDeliveredEmail = async (order) => {
  const shortId = String(order.orderId || "").slice(-8).toUpperCase();
  return sendRoleEmails({ ...order, status: "delivered", paymentStatus: "paid" }, {
    badge: "Delivered",
    badgeColor: "#0C831F",
    customerSubject: `Zypto Order #${shortId} Delivered \u2014 Final Invoice`,
    customerTitle: "Delivered! Thank You",
    customerIntro: "your order has been delivered. Here is your final receipt.",
    shopSubject: `[DELIVERED] Order #${shortId} Completed`,
    shopTitle: "Order Delivered Successfully",
    shopIntro: `order #${shortId} has been delivered to the customer.`,
    adminSubject: `[ADMIN] Order #${shortId} Delivered`,
    adminTitle: `Order #${shortId} Delivered`,
    adminIntro: `Order #${shortId} for <strong>${escapeHtml(order.customerName)}</strong> is complete.`
  });
};
var sendCancelledEmail = async (order) => {
  const shortId = String(order.orderId || "").slice(-8).toUpperCase();
  const reasonText = order.cancellationReason ? ` Reason: <strong>${escapeHtml(order.cancellationReason)}</strong>.` : "";
  return sendRoleEmails({ ...order, status: "cancelled" }, {
    badge: "Cancelled",
    badgeColor: "#dc2626",
    customerSubject: `Zypto Order #${shortId} Cancelled`,
    customerTitle: "Order Cancelled",
    customerIntro: `your order has been cancelled.${reasonText}`,
    shopSubject: `[CANCELLED] Order #${shortId}`,
    shopTitle: "Order Cancelled",
    shopIntro: `order #${shortId} has been cancelled.${reasonText}`,
    adminSubject: `[ADMIN] Order #${shortId} Cancelled`,
    adminTitle: `Order #${shortId} Cancelled`,
    adminIntro: `Order #${shortId} for <strong>${escapeHtml(order.customerName)}</strong> was cancelled.${reasonText}`
  });
};

// server.ts
var import_meta = {};
import_dotenv.default.config();
var appDir = typeof __dirname !== "undefined" ? __dirname : import_path.default.dirname((0, import_url.fileURLToPath)(import_meta.url));
var firebaseConfig;
try {
  const candidates = [
    import_path.default.resolve(appDir, "firebase-applet-config.json"),
    import_path.default.resolve(process.cwd(), "firebase-applet-config.json")
  ];
  const configPath = candidates.find((p) => (0, import_fs.existsSync)(p)) || candidates[0];
  firebaseConfig = JSON.parse((0, import_fs.readFileSync)(configPath, "utf-8"));
} catch (error) {
  console.error("Failed to load firebase-applet-config.json:", error);
  process.exit(1);
}
console.log("Initializing Firebase Client for backend tasks...");
var clientApp;
try {
  if ((0, import_app.getApps)().length === 0) {
    clientApp = (0, import_app.initializeApp)(firebaseConfig);
  } else {
    clientApp = (0, import_app.getApp)();
  }
} catch (error) {
  console.error("Firebase Client initialization error:", error);
}
var fdb;
try {
  if (clientApp) {
    fdb = (0, import_firestore.initializeFirestore)(clientApp, {
      experimentalForceLongPolling: true
    }, firebaseConfig.firestoreDatabaseId);
    console.log("Firestore client initialized successfully.");
  } else {
    console.error("Cannot initialize Firestore: clientApp is undefined");
  }
} catch (error) {
  console.error("Firestore initialization error:", error);
}
var assignmentPausedUntil = 0;
async function assignOrdersToPartners() {
  if (!fdb) {
    console.warn("Assignment Engine: Firestore (fdb) not initialized. Skipping run.");
    return;
  }
  if (Date.now() < assignmentPausedUntil) {
    return;
  }
  try {
    const ordersRef = (0, import_firestore.collection)(fdb, "orders");
    const partnersRef = (0, import_firestore.collection)(fdb, "deliveryPartners");
    const qUnassigned = (0, import_firestore.query)(
      ordersRef,
      (0, import_firestore.where)("status", "==", "packed"),
      (0, import_firestore.where)("deliveryPartnerId", "==", null)
    );
    const unassignedOrders = await (0, import_firestore.getDocs)(qUnassigned);
    if (unassignedOrders.empty) {
      console.log("No unassigned packed orders found.");
      return;
    }
    const qPartners = (0, import_firestore.query)(
      partnersRef,
      (0, import_firestore.where)("active", "==", true),
      (0, import_firestore.where)("isAvailable", "==", true)
    );
    const availablePartners = await (0, import_firestore.getDocs)(qPartners);
    if (availablePartners.empty) {
      console.log("No available partners for assignment");
      return;
    }
    const partners = availablePartners.docs.map((d) => ({ id: d.id, ...d.data() }));
    for (const orderDoc of unassignedOrders.docs) {
      const orderData = orderDoc.data();
      const shopLocation = orderData.shopLocation;
      if (!shopLocation || !shopLocation.lat || !shopLocation.lng) continue;
      let closestPartner = null;
      let minDistance = Infinity;
      for (const partner of partners) {
        if (!partner.currentLocation) continue;
        const distance = Math.sqrt(
          Math.pow(partner.currentLocation.lat - shopLocation.lat, 2) + Math.pow(partner.currentLocation.lng - shopLocation.lng, 2)
        );
        if (distance < minDistance) {
          minDistance = distance;
          closestPartner = partner;
        }
      }
      if (closestPartner) {
        console.log(`Assigning Order ${orderDoc.id} to Partner ${closestPartner.name}`);
        const orderRef = (0, import_firestore.doc)(fdb, "orders", orderDoc.id);
        await (0, import_firestore.updateDoc)(orderRef, {
          deliveryPartnerId: closestPartner.id,
          deliveryPartnerName: closestPartner.name,
          deliveryPartnerPhone: closestPartner.phone,
          status: "accepted",
          // Automatically move to accepted when assigned
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
  } catch (error) {
    const msg = String(error?.code || error?.message || error).toLowerCase();
    if (msg.includes("resource-exhausted") || msg.includes("quota")) {
      assignmentPausedUntil = Date.now() + 30 * 60 * 1e3;
      console.warn("Assignment Engine paused 30m due to Firestore quota limit.");
    } else {
      console.error("Assignment Engine Error:", error?.message || error);
    }
  }
}
async function sendSMS(phone, message) {
  console.log(`[MOCK SMS] To: ${phone} | Message: ${message}`);
  return { success: true, data: { message: "Mock SMS sent successfully" } };
}
async function startServer() {
  console.log("startServer: Initializing intervals...");
  setInterval(assignOrdersToPartners, 3e5);
  console.log("startServer: Setting up Express app...");
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use((0, import_cors.default)());
  app.use(import_express.default.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  }));
  app.use(import_express.default.urlencoded({ extended: true }));
  console.log("startServer: Defining API routes...");
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", emailConfigured: isEmailConfigured() });
  });
  app.post("/.netlify/functions/send-email", async (req, res) => {
    try {
      const { to, subject, html, text } = req.body || {};
      if (!to || !subject || !html && !text) {
        return res.status(400).json({ success: false, reason: "Recipient, subject and body are required" });
      }
      const mailSetup = createMailTransporter();
      if (!mailSetup) {
        console.warn("SMTP credentials not configured. Skipping email send.");
        return res.status(503).json({ success: false, reason: "SMTP_USER and SMTP_PASS are not configured" });
      }
      const mailOptions = {
        from: `"Zypto Sherghati" <${mailSetup.config.from}>`,
        to: String(to).trim(),
        subject: String(subject).trim(),
        text: text ? String(text) : void 0,
        html: html ? String(html) : void 0
      };
      const info = await mailSetup.transporter.sendMail(mailOptions);
      console.log("Email sent successfully:", info.messageId);
      res.json({ success: true, messageId: info.messageId });
    } catch (error) {
      console.error("Email API Route Error:", error?.message || error);
      res.status(500).json({ success: false, reason: "Failed to send email", error: error?.message });
    }
  });
  app.post("/api/email/order-confirmed", async (req, res) => {
    try {
      const results = await sendOrderConfirmation(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error) {
      console.error("error sending email:", error?.message || error);
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });
  app.post("/api/email/order-packed", async (req, res) => {
    try {
      const results = await sendPackedEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });
  app.post("/api/email/out-for-delivery", async (req, res) => {
    try {
      const results = await sendOutForDeliveryEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });
  app.post("/api/email/delivered", async (req, res) => {
    try {
      const results = await sendDeliveredEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });
  app.post("/api/email/cancelled", async (req, res) => {
    try {
      const results = await sendCancelledEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });
  app.get("/api/maps/reverse-geocode", async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return res.status(400).json({ success: false, message: "Invalid coordinates" });
      }
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ success: false, message: "Maps API key not configured" });
      }
      const geoRes = await import_axios.default.get("https://maps.googleapis.com/maps/api/geocode/json", {
        params: { latlng: `${lat},${lng}`, key: apiKey, language: "en", region: "IN" },
        timeout: 8e3
      });
      const status = geoRes.data?.status;
      if (status === "OVER_QUERY_LIMIT") {
        return res.status(429).json({ success: false, quotaExceeded: true, message: "Geocoding quota reached" });
      }
      if (status === "OK" && Array.isArray(geoRes.data?.results) && geoRes.data.results[0]?.formatted_address) {
        return res.json({
          success: true,
          address: geoRes.data.results[0].formatted_address,
          placeId: geoRes.data.results[0].place_id
        });
      }
      return res.json({ success: false, message: "Address not found for these coordinates" });
    } catch (error) {
      if (error?.response?.status === 429) {
        return res.status(429).json({ success: false, quotaExceeded: true, message: "Geocoding quota reached" });
      }
      console.error("Reverse geocode proxy error:", error?.message);
      return res.status(500).json({ success: false, message: "Reverse geocoding failed" });
    }
  });
  app.post("/.netlify/functions/send-sms", async (req, res) => {
    try {
      const { phone, otp } = req.body;
      if (!phone || !otp) {
        return res.status(400).json({ success: false, reason: "Phone and OTP are required" });
      }
      const message = `Zypto login code: ${otp}`;
      const result = await sendSMS(phone, message);
      if (result.success) {
        res.json(result);
      } else {
        res.json(result);
      }
    } catch (error) {
      console.error("SMS OTP Route Error:", error);
      res.status(500).json({ success: false, reason: "Internal server error" });
    }
  });
  app.post("/.netlify/functions/send-sms-update", async (req, res) => {
    try {
      const { phone, message } = req.body;
      if (!phone || !message) {
        return res.status(400).json({ success: false, reason: "Phone and message are required" });
      }
      const brandMessage = message.startsWith("Zypto") ? message : `Zypto: ${message}`;
      const result = await sendSMS(phone, brandMessage);
      if (result.success) {
        res.json(result);
      } else {
        res.json(result);
      }
    } catch (error) {
      console.error("SMS Update Route Error:", error);
      res.status(500).json({ success: false, reason: "Internal server error" });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    app.get("/dev-sw.js", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.send(`
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => Promise.all(clients.map((c) => c.navigate(c.url))))
  );
});
      `.trim());
    });
    console.log("startServer: Development mode detected. Initializing Vite...");
    try {
      const vite = await (0, import_vite.createServer)({
        server: {
          middlewareMode: true
        },
        appType: "spa"
      });
      app.use(vite.middlewares);
      console.log("startServer: Vite middleware ready.");
    } catch (viteError) {
      console.error("startServer: Failed to initialize Vite dev server:", viteError);
    }
  } else {
    console.log("startServer: Production mode detected. Serving static files...");
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*all", (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  console.log(`startServer: Attempting to listen on port ${PORT}...`);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`
\u{1F680} Zypto Server Ready!`);
    console.log(`\u{1F517} http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
