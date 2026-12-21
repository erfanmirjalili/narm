import { BoltIcon, CheckIcon, XIcon } from "@/components/icons";
import {
  arenaHealthStatus,
  type ArenaHealthKey,
} from "@/domain/arena/format";

const TONES: Record<
  ArenaHealthKey,
  { text: string; icon: typeof CheckIcon; bar: string }
> = {
  stable: { text: "text-accent-ink", icon: CheckIcon, bar: "bg-accent" },
  fragile: { text: "text-warn-ink", icon: BoltIcon, bar: "bg-warn" },
  critical: { text: "text-danger-ink", icon: XIcon, bar: "bg-danger" },
};

export function arenaHealthBarTone(health: number): string {
  return TONES[arenaHealthStatus(health).key].bar;
}

/**
 * Health label + icon for a simulated metric. Colour alone never carries the
 * status: the same information is written out and paired with a distinct icon.
 */
export function ArenaHealthStatus({
  health,
  detailed = false,
  className = "",
}: {
  health: number;
  detailed?: boolean;
  className?: string;
}) {
  const status = arenaHealthStatus(health);
  const tone = TONES[status.key];
  const Icon = tone.icon;

  return (
    <span
      data-testid="arena-health-status"
      data-health={status.key}
      className={`inline-flex items-center gap-1 font-bold ${tone.text} ${className}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      {detailed ? `سلامت شبیه‌سازی: ` : null}
      {status.label}
    </span>
  );
}
