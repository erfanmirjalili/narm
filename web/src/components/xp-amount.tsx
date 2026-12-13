/**
 * Renders a numeric XP amount as one LTR island inside RTL text.
 *
 * Without the isolation the Latin "XP" token next to Persian digits flips to
 * the wrong side ("XP ۳۰" instead of "۳۰ XP"). `bdi` keeps the surrounding
 * sentence intact and `dir="ltr"` locks the internal order.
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
  return (
    <bdi dir="ltr" className={`tabular-nums ${className ?? ""}`}>
      {signed && amount > 0 ? `+${amount}` : amount} XP
    </bdi>
  );
}
