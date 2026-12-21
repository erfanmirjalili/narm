import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/domain/validation/auth";
import { checkThrottle, clearThrottle, recordFailure } from "@/domain/throttle";
import { loginThrottle, loginThrottleKey } from "./login-throttle";
import { verifyPassword } from "./password";

/**
 * Auth.js configuration.
 *
 * - Credentials only (email + password) so the demo works without external providers.
 * - JWT sessions: the cookie carries the user id and role, never the password hash.
 * - The role in the token is only a hint for the UI; every protected loader calls
 *   `requireUser()` / `requireRole()` which re-reads the user from the database.
 */
export const authConfig = {
  // Host trust is left to Auth.js defaults instead of hardcoding `true`:
  // development trusts the request host, production trusts it only when a
  // canonical origin (`AUTH_URL`, defaulted from NEXT_PUBLIC_APP_URL in
  // `src/auth.ts`), `AUTH_TRUST_HOST`, or the Vercel platform opts in. A
  // spoofed Host header therefore cannot drive auth callbacks in production.
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: " ایمیل", type: "email" },
        password: { label: "رمز عبور", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse({
          email: rawCredentials?.email,
          password: rawCredentials?.password,
        });

        if (!parsed.success) return null;

        const throttleKey = await loginThrottleKey(parsed.data.email);
        if (checkThrottle(loginThrottle, throttleKey).blocked) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            passwordHash: true,
          },
        });

        if (!user?.passwordHash) {
          recordFailure(loginThrottle, throttleKey);
          return null;
        }

        const passwordMatches = await verifyPassword(
          parsed.data.password,
          user.passwordHash,
        );
        if (!passwordMatches) {
          recordFailure(loginThrottle, throttleKey);
          return null;
        }

        clearThrottle(loginThrottle, throttleKey);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as typeof session.user.role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
