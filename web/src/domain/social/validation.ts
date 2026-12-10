import { z } from "zod";

const idSchema = z.string().trim().min(1).max(64);

export const friendEmailSchema = z
  .string()
  .trim()
  .min(3, "ایمیل را وارد کن.")
  .max(200, "ایمیل بیش از حد بلند است.")
  .toLowerCase()
  .pipe(z.email("ایمیل معتبر نیست."));

export const friendshipIdSchema = idSchema;

export type FriendEmailInput = z.infer<typeof friendEmailSchema>;
