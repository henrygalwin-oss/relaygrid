#!/usr/bin/env node
/**
 * Assigns a RelayGrid RBAC custom claim ("COMMAND" or "DRIVER") to a Firebase Auth user.
 *
 * Usage:
 *   FIREBASE_ADMIN_PROJECT_ID=... \
 *   FIREBASE_ADMIN_CLIENT_EMAIL=... \
 *   FIREBASE_ADMIN_PRIVATE_KEY=... \
 *   node scripts/setRole.mjs <uid> <COMMAND|DRIVER>
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const [, , uid, roleArg] = process.argv;
const role = roleArg?.toUpperCase();

if (!uid || (role !== "COMMAND" && role !== "DRIVER")) {
  console.error("Usage: node scripts/setRole.mjs <uid> <COMMAND|DRIVER>");
  process.exit(1);
}

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error("Missing FIREBASE_ADMIN_* environment variables.");
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

await getAuth().setCustomUserClaims(uid, { role });
console.log(`Assigned role=${role} to uid=${uid}. User must refresh ID token.`);
