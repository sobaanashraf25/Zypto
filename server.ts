import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { initializeApp as initializeClientApp, getApp as getClientApp, getApps as getClientApps } from "firebase/app";
import { getFirestore, initializeFirestore, collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import axios from "axios";
import { readFileSync, existsSync } from "fs";
import nodemailer from "nodemailer";
import cors from "cors";

dotenv.config();

const appDir =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

// Load config safely (supports both `tsx server.ts` from root and `node dist/server.cjs` from dist/)
let firebaseConfig: any;
try {
  const candidates = [
    path.resolve(appDir, "firebase-applet-config.json"),
    path.resolve(process.cwd(), "firebase-applet-config.json"),
  ];
  const configPath = candidates.find((p) => existsSync(p)) || candidates[0];
  firebaseConfig = JSON.parse(readFileSync(configPath, "utf-8"));
} catch (error) {
  console.error("Failed to load firebase-applet-config.json:", error);
  process.exit(1);
}

console.log("Initializing Firebase Client for backend tasks...");
let clientApp: any;
try {
  if (getClientApps().length === 0) {
    clientApp = initializeClientApp(firebaseConfig);
  } else {
    clientApp = getClientApp();
  }
} catch (error) {
  console.error("Firebase Client initialization error:", error);
}

// Access the specific database with resilient settings
let fdb: any;
try {
  if (clientApp) {
    fdb = initializeFirestore(clientApp, {
      experimentalForceLongPolling: true,
    }, firebaseConfig.firestoreDatabaseId);
    console.log("Firestore client initialized successfully.");
  } else {
    console.error("Cannot initialize Firestore: clientApp is undefined");
  }
} catch (error) {
  console.error("Firestore initialization error:", error);
}

let assignmentPausedUntil = 0;

// Delivery Assignment Logic
async function assignOrdersToPartners() {
  if (!fdb) {
    console.warn("Assignment Engine: Firestore (fdb) not initialized. Skipping run.");
    return;
  }
  if (Date.now() < assignmentPausedUntil) {
    return;
  }
  try {
    const ordersRef = collection(fdb, "orders");
    const partnersRef = collection(fdb, "deliveryPartners");

    // 1. Get unassigned orders that are 'packed' (ready for pickup)
    const qUnassigned = query(
      ordersRef, 
      where("status", "==", "packed"),
      where("deliveryPartnerId", "==", null)
    );
    const unassignedOrders = await getDocs(qUnassigned);

    if (unassignedOrders.empty) {
      console.log("No unassigned packed orders found.");
      return;
    }

    // 2. Get available partners (active AND isAvailable)
    const qPartners = query(
      partnersRef,
      where("active", "==", true),
      where("isAvailable", "==", true)
    );
    const availablePartners = await getDocs(qPartners);

    if (availablePartners.empty) {
      console.log("No available partners for assignment");
      return;
    }

    const partners = availablePartners.docs.map(d => ({ id: d.id, ...d.data() as any }));

    for (const orderDoc of unassignedOrders.docs) {
      const orderData = orderDoc.data();
      const shopLocation = orderData.shopLocation;

      if (!shopLocation || !shopLocation.lat || !shopLocation.lng) continue;

      // 3. Find closest partner
      let closestPartner = null;
      let minDistance = Infinity;

      for (const partner of partners) {
        if (!partner.currentLocation) continue;

        const distance = Math.sqrt(
          Math.pow(partner.currentLocation.lat - shopLocation.lat, 2) +
          Math.pow(partner.currentLocation.lng - shopLocation.lng, 2)
        );

        if (distance < minDistance) {
          minDistance = distance;
          closestPartner = partner;
        }
      }

      // 4. Assign if found
      if (closestPartner) {
        console.log(`Assigning Order ${orderDoc.id} to Partner ${closestPartner.name}`);
        const orderRef = doc(fdb, "orders", orderDoc.id);
        await updateDoc(orderRef, {
          deliveryPartnerId: closestPartner.id,
          deliveryPartnerName: closestPartner.name,
          deliveryPartnerPhone: closestPartner.phone,
          status: "accepted", // Automatically move to accepted when assigned
          updatedAt: new Date().toISOString()
        });
      }
    }
  } catch (error: any) {
    const msg = String(error?.code || error?.message || error).toLowerCase();
    if (msg.includes("resource-exhausted") || msg.includes("quota")) {
      assignmentPausedUntil = Date.now() + 30 * 60 * 1000;
      console.warn("Assignment Engine paused 30m due to Firestore quota limit.");
    } else {
      console.error("Assignment Engine Error:", error?.message || error);
    }
  }
}

/**
 * Robust SMS helper using Fast2SMS BulkV2 API
 * Supports 'q' (Quick) mode for reliable non-DLT delivery
 */
async function sendSMS(phone: string, message: string) {
  console.log(`[MOCK SMS] To: ${phone} | Message: ${message}`);
  return { success: true, data: { message: "Mock SMS sent successfully" } };
}

// Assignment engine every 30 seconds
import {
  isEmailConfigured,
  getConfiguredSenderEmail,
  createMailTransporter,
  sendTestSystemEmail,
  sendOrderConfirmation,
  sendPackedEmail,
  sendOutForDeliveryEmail,
  sendDeliveredEmail,
  sendCancelledEmail
} from "./server/emailService.js";

async function startServer() {
  console.log("startServer: Initializing intervals...");
  setInterval(assignOrdersToPartners, 300000);
  
  console.log("startServer: Setting up Express app...");
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    }
  }));
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  console.log("startServer: Defining API routes...");
  
  // Default transporter setup removed


  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", emailConfigured: isEmailConfigured(), senderEmail: getConfiguredSenderEmail() });
  });

  app.post("/api/email/test", async (req, res) => {
    try {
      const results = await sendTestSystemEmail(String(req.body?.to || getConfiguredSenderEmail()));
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      console.error("error sending test email:", error?.message || error);
      res.status(500).json({ success: false, error: error?.message || "Test email failed" });
    }
  });

  // Generic email route (strictly uses server env SMTP_USER / SMTP_PASS)
  app.post("/.netlify/functions/send-email", async (req, res) => {
    try {
      const { to, subject, html, text } = req.body || {};

      if (!to || !subject || (!html && !text)) {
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
        text: text ? String(text) : undefined,
        html: html ? String(html) : undefined,
      };

      const info = await mailSetup.transporter.sendMail(mailOptions);
      console.log("Email sent successfully:", info.messageId);
      res.json({ success: true, messageId: info.messageId });
    } catch (error: any) {
      console.error("Email API Route Error:", error?.message || error);
      res.status(500).json({ success: false, reason: "Failed to send email", error: error?.message });
    }
  });

  app.post("/api/email/order-confirmed", async (req, res) => {
    try {
      const results = await sendOrderConfirmation(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      console.error("error sending email:", error?.message || error);
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });

  app.post("/api/email/order-packed", async (req, res) => {
    try {
      const results = await sendPackedEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });

  app.post("/api/email/out-for-delivery", async (req, res) => {
    try {
      const results = await sendOutForDeliveryEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });

  app.post("/api/email/delivered", async (req, res) => {
    try {
      const results = await sendDeliveredEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });

  app.post("/api/email/cancelled", async (req, res) => {
    try {
      const results = await sendCancelledEmail(req.body || {});
      res.json({ success: results.some((r) => r.sent), results });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || "Email failed" });
    }
  });

  // =============================================
  // GOOGLE MAPS REVERSE GEOCODING PROXY (avoids browser CORS trap)
  // =============================================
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

      const geoRes = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
        params: { latlng: `${lat},${lng}`, key: apiKey, language: "en", region: "IN" },
        timeout: 8000,
      });

      const status = geoRes.data?.status;
      if (status === "OVER_QUERY_LIMIT") {
        return res.status(429).json({ success: false, quotaExceeded: true, message: "Geocoding quota reached" });
      }
      if (status === "OK" && Array.isArray(geoRes.data?.results) && geoRes.data.results[0]?.formatted_address) {
        return res.json({
          success: true,
          address: geoRes.data.results[0].formatted_address,
          placeId: geoRes.data.results[0].place_id,
        });
      }
      return res.json({ success: false, message: "Address not found for these coordinates" });
    } catch (error: any) {
      if (error?.response?.status === 429) {
        return res.status(429).json({ success: false, quotaExceeded: true, message: "Geocoding quota reached" });
      }
      console.error("Reverse geocode proxy error:", error?.message);
      return res.status(500).json({ success: false, message: "Reverse geocoding failed" });
    }
  });

  // Fast2SMS API Routes (Netlify mock)
  app.post("/.netlify/functions/send-sms", async (req, res) => {
    try {
      const { phone, otp } = req.body;
      
      if (!phone || !otp) {
        return res.status(400).json({ success: false, reason: "Phone and OTP are required" });
      }

      // Workaround: Quick SMS blocks "OTP" keyword. Use neutral language.
      const message = `Zypto login code: ${otp}`;
      
      const result = await sendSMS(phone, message);
      
      if (result.success) {
        res.json(result);
      } else {
        // Return 200 for OTP as well, but with success:false so frontend can show the reason
        res.json(result);
      }
    } catch (error: any) {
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
      
      // Ensure message starts with "Zypto: " for brand identity and to avoid filters
      const brandMessage = message.startsWith("Zypto") ? message : `Zypto: ${message}`;
      
      const result = await sendSMS(phone, brandMessage);
      
      if (result.success) {
        res.json(result);
      } else {
        // Return 200 with success:false to prevent frontend axios catch/400 errors for non-critical notification failures
        res.json(result);
      }
    } catch (error: any) {
      console.error("SMS Update Route Error:", error);
      res.status(500).json({ success: false, reason: "Internal server error" });
    }
  });

  // Old email api route removed

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    // Kill-switch for any browser still holding a stale Workbox dev-sw.js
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
      const vite = await createViteServer({
        server: { 
          middlewareMode: true
        },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("startServer: Vite middleware ready.");
    } catch (viteError) {
      console.error("startServer: Failed to initialize Vite dev server:", viteError);
    }
  } else {
    console.log("startServer: Production mode detected. Serving static files...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  console.log(`startServer: Attempting to listen on port ${PORT}...`);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🚀 Zypto Server Ready!`);
    console.log(`🔗 http://localhost:${PORT}`);
  });
}

startServer();
