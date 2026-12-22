import type { CSSProperties } from "react";

function isLtrToken(token: string): boolean {
  return /[A-Za-z0-9+]/.test(token) && !/[\u0600-\u06FF]/.test(token);
}

const PUNCTUATION_ONLY = /^[،؛:!؟.,»«)\]]+$/;

/**
 * Splits a Persian sentence into word groups while keeping contiguous
 * Latin/digit runs (for example "+30 XP" or "Narm Arena") in one LTR group.
 * Standalone punctuation (like ":" or "،") stays attached to the preceding
 * word so it never floats inside a wide gap.
 * Groups stay in their original order; `row-reverse` places the first group
 * on the right, matching Persian reading direction.
 */
export function rtlGroups(text: string): string[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  const groups: { text: string; ltr: boolean }[] = [];
  for (const token of tokens) {
    if (groups.length > 0 && PUNCTUATION_ONLY.test(token)) {
      groups[groups.length - 1]!.text += token;
      continue;
    }
    const ltr = isLtrToken(token);
    const last = groups[groups.length - 1];
    if (last && last.ltr && ltr) {
      last.text += ` ${token}`;
    } else {
      groups.push({ text: token, ltr });
    }
  }
  return groups.map((group) => group.text);
}

/**
 * Renders RTL text for `next/og` images.
 *
 * Satori lays each flex child in order but ignores `direction: rtl` for text
 * runs. Separate spans inside a `row-reverse` row restore Persian word order
 * without reversing Latin/digit runs internally.
 */
export function OgRtlText({
  text,
  style,
}: {
  text: string;
  style?: CSSProperties;
}) {
  const fontSize = typeof style?.fontSize === "number" ? style.fontSize : 20;
  const groups = rtlGroups(text);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row-reverse",
        flexWrap: "wrap",
        gap: Math.round(fontSize * 0.22),
        ...style,
      }}
    >
      {groups.map((group, index) => (
        <span
          key={index}
          style={{ display: "flex", whiteSpace: "nowrap" }}
        >
          {group}
        </span>
      ))}
    </div>
  );
}
