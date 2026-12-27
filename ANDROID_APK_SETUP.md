# Signed Android APK & Gmail Notification Setup

This project builds **3 strictly separated apps** from one repository:

| App | Mode | Package ID | Where it runs |
| --- | --- | --- | --- |
| Website + Admin Panel | `VITE_APP_MODE=web` | Web only | `https://zyptosherghati.netlify.app` |
| Customer APK | `VITE_APP_MODE=user` | `com.zypto.app` | Android APK (`zypto-customer-signed.apk`) |
| Delivery Partner APK | `VITE_APP_MODE=delivery` | `com.zypto.delivery` | Android APK (`zypto-delivery-signed.apk`) |

Admin routes (`/admin/*`) are **blocked** in both Android APKs.

---

## 1. Create a Release Keystore (one time, on your computer)

```bash
keytool -genkey -v -keystore release.keystore -alias zypto -keyalg RSA -keysize 2048 -validity 10000
```

Print your SHA-1 and SHA-256 fingerprints:

```bash
keytool -list -v -keystore release.keystore -alias zypto
```

Keep `release.keystore` safe and **never commit it to GitHub**.

---

## 2. Configure Firebase for Native Google Sign-In

1. Open Firebase Console → **Project Settings** → project **`gen-lang-client-0581145814`**.
2. Add **two Android apps**:
   - `com.zypto.app` (Customer App)
   - `com.zypto.delivery` (Delivery Partner App)
3. Add **both** your release keystore **SHA-1** and **SHA-256** fingerprints to both Android apps.
4. Ensure **Authentication → Sign-in method → Google** is **Enabled**.
5. Download the updated **`google-services.json`** (containing both package names).

---

## 3. Add GitHub Repository Secrets

In GitHub → **Settings → Secrets and variables → Actions → New repository secret**, add:

| Secret Name | Value |
| --- | --- |
| `KEYSTORE_BASE64` | Output of `base64 -w 0 release.keystore` (macOS: `base64 -i release.keystore \| tr -d '\n'`) |
| `KEYSTORE_PASSWORD` | Your keystore password |
| `KEY_ALIAS` | `zypto` (or your chosen alias) |
| `KEY_PASSWORD` | Your key password |
| `GOOGLE_SERVICES_JSON_BASE64` | Output of `base64 -w 0 google-services.json` |
| `VITE_GOOGLE_MAPS_API_KEY` | Your Google Maps API key |
| `VITE_CLOUDINARY_CLOUD_NAME` | (Optional) Cloudinary cloud name |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | (Optional) Cloudinary upload preset |

Then go to **Actions → Build Signed Android APKs → Run workflow**.
Download `zypto-android-apks` containing:
- `zypto-customer-signed.apk`
- `zypto-delivery-signed.apk`

Tag a commit like `v1.0.0` to publish both APKs automatically to **GitHub Releases**.

---

## 4. Enable Gmail Order Notifications & Invoices (Netlify / Server)

1. Turn on **2-Step Verification** on your Gmail account.
2. Create a **16-character Gmail App Password** at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. In Netlify → **Site configuration → Environment variables**, add:

| Variable | Value |
| --- | --- |
| `SMTP_USER` | Your Gmail address (e.g. `ashrafsobaan@gmail.com`) |
| `SMTP_PASS` | Your 16-character Gmail App Password |
| `EMAIL_FROM` | Same Gmail address |
| `ADMIN_EMAIL` | Admin email for new order alerts |
| `VITE_APP_HOST_URL` | `https://zyptosherghati.netlify.app` |
| `VITE_API_BASE_URL` | `https://zyptosherghati.netlify.app` |
| `VITE_APP_MODE` | `web` |

Verify live email status anytime by opening:
`https://zyptosherghati.netlify.app/api/health` → should show `"emailConfigured": true`.
