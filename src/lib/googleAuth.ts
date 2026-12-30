import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import { auth } from '../firebase';

export interface GoogleSignInResult {
  user: User;
  cancelled?: false;
}

export interface GoogleSignInCancelled {
  user: null;
  cancelled: true;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Unified Google Sign-In helper for Web, Mobile Browsers, Customer APK, Shop APK, and Rider APK.
 * - On Android: uses classic Google Sign-In intent (useCredentialManager: false) + skipNativeAuth: true
 *   so it never hangs inside Credential Manager on Xiaomi/MIUI/HyperOS or older Play Services devices.
 * - On Web: uses popup with automatic redirect fallback if blocked by mobile/in-app browsers.
 */
export async function performGoogleSignIn(): Promise<GoogleSignInResult | GoogleSignInCancelled> {
  try {
    if (Capacitor.isNativePlatform()) {
      const result = await withTimeout(
        FirebaseAuthentication.signInWithGoogle({
          useCredentialManager: false,
          skipNativeAuth: true,
        }),
        35000,
        'Google Sign-In timed out. Please check your internet and try again.'
      );

      const idToken = result?.credential?.idToken;
      const accessToken = result?.credential?.accessToken || undefined;
      if (!idToken) {
        throw new Error(
          'Google Sign-In could not get a login token. Update Google Play Services and confirm this APK signing SHA-1 is registered in Firebase.'
        );
      }

      const cred = GoogleAuthProvider.credential(idToken, accessToken);
      const webResult = await withTimeout(
        signInWithCredential(auth, cred),
        20000,
        'Sign-in took too long while connecting to Zypto. Please try again.'
      );
      return { user: webResult.user };
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const webResult = await signInWithPopup(auth, provider);
      return { user: webResult.user };
    } catch (popupErr: any) {
      const pCode = String(popupErr?.code || '');
      if (
        pCode === 'auth/popup-blocked' ||
        pCode === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, provider);
        return { user: null, cancelled: true };
      }
      throw popupErr;
    }
  } catch (error: any) {
    const code = String(error?.code || '');
    const msg = String(error?.message || '').toLowerCase();

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === '12501' ||
      msg.includes('cancel') ||
      msg.includes('12501')
    ) {
      return { user: null, cancelled: true };
    }

    if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
      throw new Error(
        'This domain is not authorized for sign-in yet. Add letszypto.vercel.app in Firebase Console → Authentication → Settings → Authorized domains.'
      );
    }

    if (
      code === '10' ||
      msg.includes('developer_error') ||
      msg.includes('developer error') ||
      /\b10\b/.test(msg)
    ) {
      throw new Error(
        'Google Sign-In SHA-1 mismatch: make sure this APK is signed with the keystore matching Firebase (52:82:11:BB:3E:F3:8D:8F:30:AE:97:E8:8F:21:31:46:F0:BB:2C:B4).'
      );
    }

    if (msg.includes('12502') || code === '12502') {
      throw new Error('Sign-in is already open. Please finish or close the Google dialog and try again.');
    }

    if (msg.includes('12500') || code === '12500') {
      throw new Error(
        'Google Sign-In failed on this device. Please update Google Play Services and confirm Firebase OAuth support email is set.'
      );
    }

    if (msg.includes('network') || code === 'auth/network-request-failed' || /\b7\b/.test(msg)) {
      throw new Error('No internet connection. Please check your network and try again.');
    }

    if (msg.includes('default_web_client_id') || msg.includes('google-services')) {
      throw new Error(
        'This APK was built without google-services.json. Rebuild the APK from the latest GitHub commit.'
      );
    }

    throw error;
  }
}
