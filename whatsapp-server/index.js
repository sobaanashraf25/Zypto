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
const PORT = Number(process.env.PORT) || 8080;

let sock = null;
let currentQr = null;
let connectionState = 'connecting'; // 'connecting' | 'qr' | 'connected'
let connectedPhone = null;
let socketReadyForPairing = false;
let reconnectAttempt = 0;
let reconnectTimer = null;
let startPromise = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanPhoneDigits(rawPhone) {
  const raw = String(rawPhone ?? '').split('@')[0];
  let digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return null;

  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

function cleanPhoneToJid(rawPhone) {
  const digits = cleanPhoneDigits(rawPhone);
  return digits ? `${digits}@s.whatsapp.net` : null;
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

async function waitForPairingSocket(timeoutMs = 8000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (connectionState === 'connected') return 'connected';
    if (sock && socketReadyForPairing) return 'ready';
    await new Promise((r) => setTimeout(r, 250));
  }
  return sock ? 'ready' : 'timeout';
}

async function clearUnregisteredAuth() {
  try {
    const raw = await fs.readFile(path.join(AUTH_DIR, 'creds.json'), 'utf8');
    const creds = JSON.parse(raw);
    if (!creds?.registered) {
      await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
    }
  } catch {
    // ignore missing or unreadable creds
  }
}

async function startWhatsApp({ resetAuth = false } = {}) {
  if (startPromise) {
    await startPromise;
    if (!resetAuth) return;
  }

  startPromise = (async () => {
    try {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      if (resetAuth) {
        if (sock) {
          try {
            sock.ev.removeAllListeners('connection.update');
            sock.end(undefined);
          } catch {
            // ignore close errors
          }
          sock = null;
        }
        currentQr = null;
        connectedPhone = null;
        socketReadyForPairing = false;
        connectionState = 'connecting';
        reconnectAttempt = 0;
        await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
      } else {
        await clearUnregisteredAuth();
      }

      await fs.mkdir(AUTH_DIR, { recursive: true });
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

      const { version, isLatest } = await fetchLatestBaileysVersion();
      console.log(`Using WhatsApp Web v${version.join('.')} (isLatest: ${isLatest})`);

      const nextSock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        connectTimeoutMs: 60000,
        keepAliveIntervalMs: 30000,
        retryRequestDelayMs: 5000,
        qrTimeout: 60000,
      });

      sock = nextSock;

      nextSock.ev.on('creds.update', saveCreds);

      nextSock.ev.on('connection.update', async (update) => {
        if (sock !== nextSock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          currentQr = qr;
          connectionState = 'qr';
          connectedPhone = null;
          socketReadyForPairing = true;
        }

        if (connection === 'open') {
          currentQr = null;
          connectionState = 'connected';
          socketReadyForPairing = false;
          reconnectAttempt = 0;
          const jid = nextSock.user?.id || '';
          connectedPhone = jid.split(':')[0].split('@')[0] || null;
          console.log('WhatsApp connected:', connectedPhone || 'Linked device');
        }

        if (connection === 'close') {
          sock = null;
          currentQr = null;
          connectedPhone = null;
          socketReadyForPairing = false;

          const statusCode =
            lastDisconnect?.error?.output?.statusCode ??
            lastDisconnect?.error?.statusCode;
          const isLoggedOut = statusCode === DisconnectReason.loggedOut;
          const isRestartRequired = statusCode === DisconnectReason.restartRequired;

          if (isLoggedOut) {
            console.log('WhatsApp logged out (401). Clearing ./auth_info for fresh pairing...');
            connectionState = 'connecting';
            reconnectAttempt = 0;
            await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
            scheduleReconnect(1500);
          } else if (isRestartRequired) {
            console.log('WhatsApp restart required (515) after pairing. Reconnecting immediately...');
            connectionState = 'connecting';
            reconnectAttempt = 0;
            scheduleReconnect(500);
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
      startPromise = null;
    }
  })();

  await startPromise;
}

function renderConnectedPage() {
  const safePhone = connectedPhone ? `+${escapeHtml(connectedPhone)}` : 'Linked Device';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatsApp Connected</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:32px 24px;max-width:390px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    .badge{display:inline-flex;align-items:center;gap:8px;background:#dcfce7;color:#166534;font-weight:700;font-size:14px;padding:8px 16px;border-radius:999px;margin-bottom:14px}
    h1{margin:0 0 8px;font-size:24px}
    p{margin:0;color:#475569;font-size:14px;line-height:1.5}
    .num{margin-top:14px;font-family:monospace;font-size:15px;font-weight:700;color:#0f172a;background:#f1f5f9;padding:8px 14px;border-radius:10px;display:inline-block}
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
</html>`;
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

app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/status', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (connectionState === 'connected') {
    return res.status(200).send(renderConnectedPage());
  }

  return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatsApp Status</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:30px 24px;max-width:390px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5}
    .btn{display:block;width:100%;padding:12px 16px;border-radius:12px;font-size:14px;font-weight:700;text-decoration:none;background:#0f172a;color:#fff}
    .btn-secondary{background:#f1f5f9;color:#0f172a;margin-top:8px}
  </style>
</head>
<body>
  <div class="card">
    <h1>Status: ${escapeHtml(connectionState)}</h1>
    <p>Not linked yet. If you just scanned or entered the code, wait a few seconds and tap Refresh Status.</p>
    <a href="/status" class="btn">Refresh Status</a>
    <a href="/qr" class="btn btn-secondary">Back to QR Code</a>
  </div>
</body>
</html>`);
});

app.get('/qr', async (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (connectionState === 'connected') {
    return res.status(200).send(renderConnectedPage());
  }

  // Always clear stale auth_info and start a fresh pairing socket before showing a new QR code
  await startWhatsApp({ resetAuth: true });
  await waitForPairingSocket(8000);

  if (connectionState === 'connected') {
    return res.status(200).send(renderConnectedPage());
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
  <title>Link WhatsApp</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:28px 24px;max-width:400px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5}
    .qr-box{width:260px;height:260px;margin:0 auto 16px;border-radius:16px;border:1px solid #e2e8f0;display:flex;align-items:center;justify-content:center;background:#f8fafc;overflow:hidden}
    .qr-box img{width:100%;height:100%;display:block}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 16px;border-radius:12px;border:0;font-size:14px;font-weight:700;cursor:pointer;text-decoration:none}
    .btn-primary{background:#0f172a;color:#fff}
    .btn-secondary{background:#f1f5f9;color:#0f172a;margin-top:8px}
    .btn-green{background:#16a34a;color:#fff;margin-top:8px}
    .divider{margin:20px 0 14px;border-top:1px solid #e2e8f0;padding-top:16px}
    .input{width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:12px;font-size:14px;font-weight:600;outline:none}
    .input:focus{border-color:#0f172a}
    .hint{font-size:12px;color:#64748b;margin-top:10px}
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
          : `<span style="font-size:13px;font-weight:600;color:#64748b;">Generating QR code... Tap Refresh QR below.</span>`
      }
    </div>

    <a href="/qr" class="btn btn-primary">Refresh QR</a>
    <a href="/status" class="btn btn-secondary">Check Connection Status</a>

    <div class="divider">
      <p style="margin-bottom:10px;font-size:13px;font-weight:700;color:#0f172a;">QR not linking? Use 8-digit pairing code:</p>
      <form action="/pair" method="GET">
        <input class="input" type="tel" name="phone" placeholder="919234999121" required />
        <button type="submit" class="btn btn-green">Get 8-Digit Pairing Code</button>
      </form>
      <div class="hint">In WhatsApp: Linked Devices &gt; Link a Device &gt; Link with phone number instead.</div>
    </div>
  </div>
</body>
</html>`);
});

app.get('/pair', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  const rawPhone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
  const wantsJson = req.query.format === 'json' || req.accepts(['html', 'json']) === 'json';

  if (connectionState === 'connected') {
    if (wantsJson) {
      return res.status(200).json({ success: true, connected: true, phone: connectedPhone });
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(renderConnectedPage());
  }

  if (!rawPhone) {
    if (wantsJson) {
      return res.status(400).json({ success: false, error: 'phone query parameter is required (e.g. /pair?phone=91XXXXXXXXXX)' });
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pair via Phone Number</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:28px 24px;max-width:400px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5}
    .input{width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:12px;font-size:15px;font-weight:600;margin-bottom:12px}
    .btn{display:block;width:100%;padding:12px 16px;border-radius:12px;border:0;font-size:14px;font-weight:700;cursor:pointer;text-decoration:none;background:#16a34a;color:#fff}
    .back{display:inline-block;margin-top:14px;font-size:13px;font-weight:600;color:#475569;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1>Link with Phone Number</h1>
    <p>Enter your WhatsApp number with country code (no +), e.g. <strong>919234999121</strong>.</p>
    <form action="/pair" method="GET">
      <input class="input" type="tel" name="phone" placeholder="919234999121" required />
      <button type="submit" class="btn">Get 8-Digit Code</button>
    </form>
    <a href="/qr" class="back">Back to QR Code</a>
  </div>
</body>
</html>`);
  }

  const digits = cleanPhoneDigits(rawPhone);
  if (!digits) {
    if (wantsJson) {
      return res.status(400).json({ success: false, error: 'Invalid phone number. Use 91XXXXXXXXXX.' });
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(400).send(`<!DOCTYPE html>
<html lang="en"><body style="font-family:system-ui;padding:32px;text-align:center;">
  <h2>Invalid Phone Number</h2>
  <p>Please provide 10 to 15 digits (e.g. 919234999121).</p>
  <a href="/pair">Try Again</a>
</body></html>`);
  }

  try {
    // Always clear stale auth_info and open a fresh socket before requesting a new pairing code
    await startWhatsApp({ resetAuth: true });
    const status = await waitForPairingSocket(8000);
    if (status === 'connected') {
      if (wantsJson) {
        return res.status(200).json({ success: true, connected: true, phone: connectedPhone });
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(renderConnectedPage());
    }
    if (!sock) {
      throw new Error('WhatsApp socket is still initializing. Please try again in 3 seconds.');
    }

    const rawCode = await sock.requestPairingCode(digits);
    const formattedCode = String(rawCode || '').match(/.{1,4}/g)?.join('-') || String(rawCode || '');

    if (wantsJson) {
      return res.status(200).json({ success: true, phone: digits, code: rawCode, formattedCode });
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatsApp Pairing Code</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}
    .card{background:#fff;border-radius:20px;padding:30px 24px;max-width:400px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5}
    .code{font-family:monospace;font-size:32px;font-weight:800;letter-spacing:3px;background:#f0fdf4;color:#166534;border:2px dashed #86efac;border-radius:14px;padding:16px;margin:0 auto 18px}
    .btn{display:block;width:100%;padding:12px 16px;border-radius:12px;font-size:14px;font-weight:700;text-decoration:none;background:#0f172a;color:#fff}
    .btn-secondary{background:#f1f5f9;color:#0f172a;margin-top:8px}
  </style>
</head>
<body>
  <div class="card">
    <h1>Your 8-Digit Pairing Code</h1>
    <p>For <strong>+${escapeHtml(digits)}</strong>. Open <strong>WhatsApp &gt; Linked Devices &gt; Link a Device &gt; Link with phone number instead</strong> and enter:</p>
    <div class="code">${escapeHtml(formattedCode)}</div>
    <a href="/status" class="btn">Check Connection Status</a>
    <a href="/pair?phone=${encodeURIComponent(digits)}" class="btn btn-secondary">Generate New Code</a>
  </div>
</body>
</html>`);
  } catch (err) {
    const message = err?.message || 'Could not generate pairing code. Please try again.';
    if (wantsJson) {
      return res.status(500).json({ success: false, error: message });
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(500).send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Pairing Error</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;font-family:system-ui;padding:16px;">
  <div style="background:#fff;border-radius:20px;padding:28px 24px;max-width:390px;width:100%;text-align:center;">
    <h2 style="margin:0 0 8px;">Could Not Generate Code</h2>
    <p style="color:#475569;font-size:14px;">${escapeHtml(message)}</p>
    <a href="/qr" style="display:block;padding:12px;background:#0f172a;color:#fff;border-radius:12px;text-decoration:none;font-weight:700;margin-top:16px;">Back to QR &amp; Retry</a>
  </div>
</body>
</html>`);
  }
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
      error: 'WhatsApp is not connected yet. Open /qr or /pair to link your device first.',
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
