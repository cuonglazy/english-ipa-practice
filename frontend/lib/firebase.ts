import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, type User } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyBGkP-jmO8lJ_Muz7RW6DIxVOfMVHn1ecQ",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "english-ipa-practice.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "english-ipa-practice",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "english-ipa-practice.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "449505162039",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:449505162039:web:43560638fb3658fb2460b2",
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const firestore = getFirestore(firebaseApp);
export const firebaseAuth = getAuth(firebaseApp);

let authenticationPromise: Promise<User> | null = null;

export function ensureFirebaseUser() {
  if (firebaseAuth.currentUser) return Promise.resolve(firebaseAuth.currentUser);
  authenticationPromise ??= signInAnonymously(firebaseAuth)
    .then(({ user }) => user)
    .catch((error) => {
      authenticationPromise = null;
      const code = (error as { code?: string }).code;
      if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") {
        throw new Error("Firebase Authentication chưa bật đăng nhập Anonymous. Hãy bật provider Anonymous trong Firebase Console.");
      }
      throw error;
    });
  return authenticationPromise;
}
