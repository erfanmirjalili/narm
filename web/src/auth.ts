import NextAuth from "next-auth";
import { authConfig } from "@/server/auth/config";

// In production Auth.js should build callback URLs from the canonical origin
// rather than the request Host header. `next.config.ts` already requires
// NEXT_PUBLIC_APP_URL in production, so reuse it unless a dedicated AUTH_URL
// is supplied. Setting AUTH_URL also lets Auth.js keep host trust on.
if (
  process.env.NODE_ENV === "production" &&
  !process.env.AUTH_URL &&
  !process.env.NEXTAUTH_URL &&
  process.env.NEXT_PUBLIC_APP_URL?.trim()
) {
  process.env.AUTH_URL = process.env.NEXT_PUBLIC_APP_URL.trim();
}

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
