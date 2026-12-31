import {
  getConfiguredSenderEmail,
  isEmailConfigured,
  sendCancelledEmail,
  sendDeliveredEmail,
  sendOrderConfirmation,
  sendOutForDeliveryEmail,
  sendPackedEmail,
  sendTestSystemEmail,
} from '../server/emailService.js';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const rawPath = String(req.url || '').split('?')[0];

  if (req.method === 'GET' && rawPath.endsWith('/health')) {
    return res.status(200).json({
      status: 'ok',
      environment: 'vercel-function',
      emailConfigured: isEmailConfigured(),
      senderEmail: getConfiguredSenderEmail(),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const body = req.body || {};

  try {
    if (rawPath.endsWith('/email/test')) {
      const results = await sendTestSystemEmail(String(body.to || getConfiguredSenderEmail()));
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }
    if (rawPath.endsWith('/email/order-confirmed')) {
      const results = await sendOrderConfirmation(body);
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }
    if (rawPath.endsWith('/email/order-packed')) {
      const results = await sendPackedEmail(body);
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }
    if (rawPath.endsWith('/email/out-for-delivery')) {
      const results = await sendOutForDeliveryEmail(body);
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }
    if (rawPath.endsWith('/email/delivered')) {
      const results = await sendDeliveredEmail(body);
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }
    if (rawPath.endsWith('/email/cancelled')) {
      const results = await sendCancelledEmail(body);
      return res.status(200).json({ success: results.some((r) => r.sent), results });
    }

    return res.status(404).json({ success: false, error: 'Unknown API endpoint' });
  } catch (error: any) {
    console.error('Vercel API Email Error:', error?.message || error);
    return res.status(500).json({ success: false, error: error?.message || 'Email request failed' });
  }
}
