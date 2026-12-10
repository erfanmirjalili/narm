/**
 * Fixed presentation options for profile settings (S4-C).
 *
 * Both lists are allow-lists: a user cannot send a free-form timezone or an
 * uploaded avatar. Keeping the values here means the form, the Zod schema, the
 * header and the tests all agree on the same identifiers.
 */

export const AVATAR_KEYS = ["owl", "fox", "panda", "turtle", "cat", "crab"] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

export type AvatarOption = {
  key: AvatarKey;
  glyph: string;
  label: string;
};

export const AVATARS: readonly AvatarOption[] = [
  { key: "owl", glyph: "🦉", label: "جغد" },
  { key: "fox", glyph: "🦊", label: "روباه" },
  { key: "panda", glyph: "🐼", label: "پاندا" },
  { key: "turtle", glyph: "🐢", label: "لاک‌پشت" },
  { key: "cat", glyph: "🐱", label: "گربه" },
  { key: "crab", glyph: "🦀", label: "خرچنگ" },
];

export function isAvatarKey(value: string): value is AvatarKey {
  return (AVATAR_KEYS as readonly string[]).includes(value);
}

/** Always returns a renderable avatar, even for legacy/unknown stored keys. */
export function avatarFor(key: string): AvatarOption {
  return AVATARS.find((avatar) => avatar.key === key) ?? AVATARS[0]!;
}

export const SUPPORTED_TIME_ZONES = [
  "Asia/Tehran",
  "UTC",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Europe/Berlin",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
] as const;

export type SupportedTimeZone = (typeof SUPPORTED_TIME_ZONES)[number];

export const TIME_ZONE_OPTIONS: readonly {
  value: SupportedTimeZone;
  label: string;
}[] = [
  { value: "Asia/Tehran", label: "تهران (UTC+03:30)" },
  { value: "UTC", label: "UTC" },
  { value: "Asia/Dubai", label: "دبی (UTC+04:00)" },
  { value: "Asia/Kolkata", label: "هند (UTC+05:30)" },
  { value: "Asia/Tokyo", label: "توکیو (UTC+09:00)" },
  { value: "Europe/Berlin", label: "برلین (UTC+01:00 / +02:00)" },
  { value: "Europe/London", label: "لندن (UTC+00:00 / +01:00)" },
  { value: "America/New_York", label: "نیویورک (UTC−05:00 / −04:00)" },
  { value: "America/Los_Angeles", label: "لس‌آنجلس (UTC−08:00 / −07:00)" },
  { value: "Australia/Sydney", label: "سیدنی (UTC+10:00 / +11:00)" },
];

export function isSupportedTimeZone(value: string): value is SupportedTimeZone {
  return (SUPPORTED_TIME_ZONES as readonly string[]).includes(value);
}

export function timeZoneLabel(value: string): string {
  return TIME_ZONE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
