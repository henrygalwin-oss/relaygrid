"use client";

import { getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from "firebase/auth";

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
}

function getClientAuth(): Auth | null {
  if (!isFirebaseClientConfigured()) return null;
  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
          authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
          appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
        });
  return app ? getAuth(app) : null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ token: string; email: string } | null> {
  const auth = getClientAuth();
  if (!auth) return null;
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const token = await cred.user.getIdToken();
  return { token, email: cred.user.email ?? email };
}

export async function getCurrentIdToken(): Promise<string | null> {
  const auth = getClientAuth();
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function signOutFirebase(): Promise<void> {
  const auth = getClientAuth();
  if (auth) {
    await signOut(auth);
  }
}
