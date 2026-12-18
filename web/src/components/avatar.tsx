export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  const className =
    size === "sm" ? "size-8 text-xs" : "size-10 text-sm";

  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand via-brand-strong to-brand-ink font-black text-on-brand ring-2 ring-surface ${className}`}
    >
      {initial}
    </span>
  );
}
