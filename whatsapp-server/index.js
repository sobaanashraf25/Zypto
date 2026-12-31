import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocketModule, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';

const makeWASocket =
  typeof makeWASocketModule === 'function'
    ? makeWASocketModule
    : makeWASocketModule?.default;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.resolve(__dirname, 'auth_info');
const PORT = Number(process.env.PORT) || 3000;

let sock = null;
let currentQr = null;
let connectionState = 'connecting'; // 'connecting' | 'qr' | 'connected'
let connectedPhone = null;
let reconnectAttempt = 0;
let reconnectTimer = null;
let isStarting = false;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanPhoneToJid(rawPhone) {
  const raw = String(rawPhone ?? '').split('@')[0];
  let digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return null;

  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return `${digits}@s.whatsapp.net`;
}

function verifyApiKey(providedKey, expectedKey) {
  if (!providedKey || !expectedKey) return false;
  const a = Buffer.from(String(providedKey), 'utf8');
  const b = Buffer.from(String(expectedKey), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function scheduleReconnect(delayMs) {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    startWhatsApp();
  }, delayMs);
}

async function startWhatsApp() {
  if (isStarting) return;
  isStarting = true;

  try {
    await fs.mkdir(AUTH_DIR, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest?.version;
    } catch {
      version = undefined;
    }

    const nextSock = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      logger: pino({ level: 'silent' }),
      browser: Browsers.ubuntu('Chrome'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    sock = nextSock;

    nextSock.ev.on('creds.update', saveCreds);

    nextSock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        currentQr = qr;
        connectionState = 'qr';
        connectedPhone = null;
      }

      if (connection === 'open') {
        currentQr = null;
        connectionState = 'connected';
        reconnectAttempt = 0;
        const jid = nextSock.user?.id || '';
        connectedPhone = jid.split(':')[0].split('@')[0] || null;
        console.log('WhatsApp connected:', connectedPhone || 'Linked device');
      }

      if (connection === 'close') {
        sock = null;
        currentQr = null;
        connectedPhone = null;

        const statusCode =
          lastDisconnect?.error?.output?.statusCode ??
          lastDisconnect?.error?.statusCode;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        if (isLoggedOut) {
          console.log('WhatsApp logged out. Clearing ./auth_info for fresh QR...');
          connectionState = 'connecting';
          reconnectAttempt = 0;
          await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
          scheduleReconnect(1500);
        } else {
          connectionState = 'connecting';
          reconnectAttempt += 1;
          const delay = Math.min(15000, 2000 * reconnectAttempt);
          console.log(`WhatsApp disconnected (code ${statusCode ?? 'unknown'}). Reconnecting in ${delay}ms...`);
          scheduleReconnect(delay);
        }
      }
    });
  } catch (err) {
    console.error('WhatsApp startup error:', err?.message || err);
    connectionState = 'connecting';
    reconnectAttempt += 1;
    scheduleReconnect(Math.min(15000, 3000 * reconnectAttempt));
  } finally {
    isStarting = false;
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.get('/', (_req, res) => {
  res.redirect('/qr');
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/qr', async (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (connectionState === 'connected') {
    const safePhone = connectedPhone ? `+${escapeHtml(connectedPhone)}` : 'Linked Device';
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatsApp Connected</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:32px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    .badge{display:inline-flex;align-items:center;gap:8px;background:#dcfce7;color:#166534;font-weight:700;font-size:14px;padding:8px 16px;border-radius:999px;margin-bottom:14px}
    h1{margin:0 0 8px;font-size:24px}
    p{margin:0;color:#475569;font-size:14px;line-height:1.5}
    .num{margin-top:12px;font-family:monospace;font-size:14px;font-weight:700;color:#0f172a;background:#f1f5f9;padding:8px 12px;border-radius:10px;display:inline-block}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">● Connected</div>
    <h1>WhatsApp Ready</h1>
    <p>Your WhatsApp session is linked and ready to send shop order notifications.</p>
    <div class="num">${safePhone}</div>
  </div>
</body>
</html>`);
  }

  let qrDataUrl = '';
  if (currentQr) {
    try {
      qrDataUrl = await QRCode.toDataURL(currentQr, { width: 320, margin: 2 });
    } catch {
      qrDataUrl = '';
    }
  }

  return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="refresh" content="5" />
  <title>Link WhatsApp</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5}
    .qr-box{width:260px;height:260px;margin:0 auto 16px;border-radius:16px;border:1px solid #e2e8f0;display:flex;align-items:center;justify-content:center;background:#f8fafc;overflow:hidden}
    .qr-box img{width:100%;height:100%;display:block}
    .hint{font-size:12px;color:#64748b}
  </style>
</head>
<body>
  <div class="card">
    <h1>Pair WhatsApp</h1>
    <p>Open <strong>WhatsApp &gt; Linked Devices &gt; Link a Device</strong> and scan this code.</p>
    <div class="qr-box">
      ${
        qrDataUrl
          ? `<img src="${qrDataUrl}" alt="WhatsApp Pairing QR Code" />`
          : `<span style="font-size:13px;font-weight:600;color:#64748b;">Generating QR code...</span>`
      }
    </div>
    <div class="hint">Page refreshes automatically every 5 seconds.</div>
  </div>
</body>
</html>`);
});

app.post('/send', async (req, res) => {
  const expectedKey = String(process.env.WA_API_KEY || '').trim();
  if (!expectedKey) {
    return res.status(503).json({
      success: false,
      error: 'WA_API_KEY is not configured on the server',
    });
  }

  const providedKey = req.get('x-api-key');
  if (!verifyApiKey(providedKey, expectedKey)) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or missing x-api-key',
    });
  }

  const { phone, message } = req.body || {};
  if (typeof phone !== 'string' && typeof phone !== 'number') {
    return res.status(400).json({ success: false, error: 'phone is required' });
  }
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ success: false, error: 'message is required' });
  }
  if (message.length > 4096) {
    return res.status(400).json({ success: false, error: 'message exceeds 4096 characters' });
  }

  const jid = cleanPhoneToJid(phone);
  if (!jid) {
    return res.status(400).json({
      success: false,
      error: 'Invalid phone number. Provide 10 to 15 digits (e.g. 91XXXXXXXXXX).',
    });
  }

  if (connectionState !== 'connected' || !sock) {
    return res.status(503).json({
      success: false,
      error: 'WhatsApp is not connected yet. Open /qr and scan the code first.',
    });
  }

  try {
    await sock.sendMessage(jid, { text: message.trim() });
    return res.status(200).json({ success: true, jid });
  } catch (err) {
    console.error('Failed to send WhatsApp message:', err?.message || err);
    return res.status(500).json({
      success: false,
      error: 'Failed to send WhatsApp message',
    });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`WhatsApp API server listening on port ${PORT}`);
  startWhatsApp();
});
