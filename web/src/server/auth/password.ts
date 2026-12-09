import "server-only";
import bcrypt from "bcryptjs";

/**
 * Password hashing lives behind this module so the rest of the app never
 * touches the algorithm directly. Cost 12 keeps logins fast enough locally
 * while staying expensive for offline guessing.
 */
const BCRYPT_COST = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
