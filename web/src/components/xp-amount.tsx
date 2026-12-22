import { formatFaNumber } from "@/domain/format";

/**
 * Renders a numeric XP amount as one LTR island inside RTL text.
 *
 * Digits use Persian numerals like the rest of the UI, while the Latin "XP"
 * suffix stays inside a `bdi dir="ltr"` island so the order never flips to
 * "XP ۳۰" next to Persian text.
 */
export function XpAmount({
  amount,
  signed = false,
  className,
}: {
  amount: number;
  signed?: boolean;
  className?: string;
}) {
  const sign = signed && amount > 0 ? "+" : "";
  return (
    <bdi dir="ltr" className={`tabular-nums ${className ?? ""}`}>
      {sign}
      {formatFaNumber(amount)} XP
    </bdi>
  );
}
