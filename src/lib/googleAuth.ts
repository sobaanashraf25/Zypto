import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { GoogleAuthProvider, signInWithCredential, signInWithPopup, User } from 'firebase/auth';
import { auth } from '../firebase';

export interface GoogleSignInResult {
  user: User;
  cancelled?: false;
}

export interface GoogleSignInCancelled {
  user: null;
  cancelled: true;
}

/**
 * Unified Google Sign-In helper for Web, Android Customer APK, Shop APK, and Rider APK.
 * Uses native Firebase Authentication plugin on Capacitor builds and popup auth on Web.
 */
export async function performGoogleSignIn(): Promise<GoogleSignInResult | GoogleSignInCancelled> {
  try {
    if (Capacitor.isNativePlatform()) {
      const result = await FirebaseAuthentication.signInWithGoogle();
      const idToken = result.credential?.idToken;

      if (idToken) {
        const cred = GoogleAuthProvider.credential(idToken);
        const webResult = await signInWithCredential(auth, cred);
        return { user: webResult.user };
      }

      if (auth.currentUser) {
        return { user: auth.currentUser };
      }

      throw new Error(
        'Google Sign-In did not return a token. Ensure google-services.json includes this app package and the signing SHA-1 in Firebase Console.'
      );
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const webResult = await signInWithPopup(auth, provider);
    return { user: webResult.user };
  } catch (error: any) {
    const code = String(error?.code || '');
    const msg = String(error?.message || '').toLowerCase();

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      msg.includes('cancel') ||
      msg.includes('12501')
    ) {
      return { user: null, cancelled: true };
    }

    if (
      msg.includes('developer_error') ||
      msg.includes('developer error') ||
      /\b10\b/.test(msg)
    ) {
      throw new Error(
        'Google Sign-In needs this APK package name and SHA-1 fingerprint added in Firebase Console (google-services.json).'
      );
    }

    if (msg.includes('default_web_client_id') || msg.includes('google-services')) {
      throw new Error(
        'This APK was built without google-services.json. Add GOOGLE_SERVICES_JSON_BASE64 in GitHub Secrets and rebuild.'
      );
    }

    throw error;
  }
}
