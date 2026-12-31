import express from "express";
import serverless from "serverless-http";
import cors from "cors";
import {
  getConfiguredSenderEmail,
  isEmailConfigured,
  sendTestSystemEmail,
  sendOrderConfirmation,
  sendPackedEmail,
  sendOutForDeliveryEmail,
  sendDeliveredEmail,
  sendCancelledEmail,
} from "../../server/emailService.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    environment: "netlify-function",
    emailConfigured: isEmailConfigured(),
    senderEmail: getConfiguredSenderEmail(),
  });
});

app.post("/api/email/test", async (req, res) => {
  try {
    const info = await sendTestSystemEmail(String(req.body?.to || getConfiguredSenderEmail()));
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Test email failed" });
  }
});

app.post("/api/email/order-confirmed", async (req, res) => {
  try {
    const info = await sendOrderConfirmation(req.body || {});
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    console.error("error sending confirmation email:", error?.message || error);
    res.status(500).json({ success: false, error: error?.message || "Email failed" });
  }
});

app.post("/api/email/order-packed", async (req, res) => {
  try {
    const info = await sendPackedEmail(req.body || {});
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Email failed" });
  }
});

app.post("/api/email/out-for-delivery", async (req, res) => {
  try {
    const info = await sendOutForDeliveryEmail(req.body || {});
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Email failed" });
  }
});

app.post("/api/email/delivered", async (req, res) => {
  try {
    const info = await sendDeliveredEmail(req.body || {});
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Email failed" });
  }
});

app.post("/api/email/cancelled", async (req, res) => {
  try {
    const info = await sendCancelledEmail(req.body || {});
    res.json({ success: info.some((r) => r.sent), results: info });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error?.message || "Email failed" });
  }
});

export const handler = serverless(app);
