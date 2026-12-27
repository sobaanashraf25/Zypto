const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const cors = require('cors')({ origin: true });
const Razorpay = require('razorpay');
const crypto = require('crypto');

admin.initializeApp();

// create reusable transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

exports.sendEmail = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, reason: 'Method Not Allowed' });
    }

    try {
      const { to, subject, text, html } = req.body;

      if (!to || !subject) {
        return res.status(400).json({ success: false, reason: 'Missing required fields' });
      }

      await transporter.sendMail({
        from: `"Zypto Support" <${process.env.SMTP_USER}>`,
        to,
        subject,
        text,
        html,
      });

      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Failed to send email:', error);
      res.status(500).json({ success: false, reason: error.message });
    }
  });
});

exports.sendSms = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, reason: 'Method Not Allowed' });
    }

    try {
      const { phone, message, otp } = req.body;

      if (!phone) {
        return res.status(400).json({ success: false, error: 'Phone number is required' });
      }

      // Simulate SMS sending functionality since free Twilio/etc isn't setup.
      console.log(`[SMS MOCK] Sending SMS to ${phone}`);
      if (otp) {
        console.log(`[SMS MOCK] Text: Your Zypto OTP is: ${otp}. Valid for 5 minutes.`);
      } else if (message) {
        console.log(`[SMS MOCK] Text: ${message}`);
      }

      res.status(200).json({ success: true, message: 'SMS sent successfully (mocked)' });
    } catch (error) {
      console.error('SMS sending failed:', error);
      res.status(500).json({ success: false, error: 'Failed to send SMS' });
    }
  });
});


// Razorpay Functions
exports.razorpayCreateOrder = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, message: 'Method Not Allowed' });
    }

    try {
      const { amount, receipt } = req.body;

      if (!amount || !receipt) {
        return res.status(400).json({ success: false, message: 'Missing amount or receipt' });
      }

      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        console.error('Razorpay credentials missing');
        return res.status(500).json({ success: false, message: 'Server configuration error' });
      }

      const instance = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });

      const options = {
        amount: Math.round(amount * 100), // amount in the smallest currency unit (paise)
        currency: "INR",
        receipt: receipt
      };

      const order = await instance.orders.create(options);
      
      res.status(200).json({
        success: true,
        order
      });

    } catch (error) {
      console.error('Error creating Razorpay order:', error);
      res.status(500).json({
        success: false,
        message: 'Could not create order',
        error: error.message
      });
    }
  });
});


exports.razorpayVerify = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    // Only allow POST
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, message: 'Method Not Allowed' });
    }

    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Missing required parameters' });
      }
      
      if (!process.env.RAZORPAY_KEY_SECRET) {
        return res.status(500).json({ success: false, message: 'Server configuration error' });
      }

      const body = razorpay_order_id + "|" + razorpay_payment_id;
      
      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body.toString())
        .digest("hex");

      const isAuthentic = expectedSignature === razorpay_signature;

      if (isAuthentic) {
        res.status(200).json({
          success: true,
          message: 'Payment verified successfully'
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Payment verification failed'
        });
      }

    } catch (error) {
      console.error('Error verifying Razorpay payment:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  });
});

exports.sendPushNotification = functions.https.onCall(async (data, context) => {
  try {
    const { tokens, title, body, payload } = data;

    if (!tokens || tokens.length === 0) {
      return { success: false, message: 'No tokens provided' };
    }

    const message = {
      notification: {
        title: title || 'Zypto',
        body: body || 'New Notification'
      },
      data: payload || {},
      tokens: Array.isArray(tokens) ? tokens : [tokens]
    };

    const response = await admin.messaging().sendMulticast(message);
    
    return {
      success: true,
      successCount: response.successCount,
      failureCount: response.failureCount,
      responses: response.responses
    };
  } catch (error) {
    console.error('Error sending push notification:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});
