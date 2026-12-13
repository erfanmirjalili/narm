import type { AvatarKey } from "@/domain/settings/options";

/**
 * Pixel-art profile avatars (S4-C follow-up).
 *
 * Two hand-drawn 16×16 characters keep the profile fun without adding image
 * files, uploads or an animation library. The eyes blink through a small CSS
 * keyframe that the reduced-motion rule in `globals.css` disables.
 */

type AvatarArtProps = {
  avatar: AvatarKey;
  className?: string;
  label?: string;
};

export function AvatarArt({ avatar, className, label }: AvatarArtProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-avatar={avatar}
      className={className}
    >
      {avatar === "girl" ? <Girl /> : <Boy />}
    </svg>
  );
}

function Eyes({ y = 6 }: { y?: number }) {
  return (
    <g className="avatar-blink">
      <rect x="5" y={y} width="2" height="2" fill="#241a12" />
      <rect x="9" y={y} width="2" height="2" fill="#241a12" />
      <rect x="5" y={y} width="1" height="1" fill="#fff7ea" />
      <rect x="9" y={y} width="1" height="1" fill="#fff7ea" />
    </g>
  );
}

function Boy() {
  return (
    <g>
      {/* ears + face */}
      <rect x="3" y="6" width="1" height="2" fill="#d9a066" />
      <rect x="12" y="6" width="1" height="2" fill="#d9a066" />
      <rect x="4" y="4" width="8" height="7" fill="#f2c38b" />

      {/* bowl-cut hair and fringe */}
      <rect x="4" y="1" width="8" height="3" fill="#3b2a20" />
      <rect x="3" y="2" width="10" height="2" fill="#3b2a20" />
      <rect x="3" y="4" width="1" height="3" fill="#3b2a20" />
      <rect x="12" y="4" width="1" height="3" fill="#3b2a20" />
      <rect x="4" y="3" width="3" height="1" fill="#4b382b" />
      <rect x="9" y="3" width="3" height="1" fill="#4b382b" />

      <Eyes />

      {/* nose, mouth and cheeks */}
      <rect x="7" y="8" width="2" height="1" fill="#d9a066" />
      <rect x="7" y="9" width="2" height="1" fill="#b45309" />
      <rect x="4" y="8" width="1" height="1" fill="#eba07a" />
      <rect x="11" y="8" width="1" height="1" fill="#eba07a" />

      {/* neck + shirt */}
      <rect x="7" y="10" width="2" height="1" fill="#e0ae78" />
      <rect x="6" y="11" width="4" height="1" fill="#f8fafc" />
      <rect x="3" y="12" width="10" height="4" fill="#4f7cff" />
      <rect x="4" y="11" width="2" height="1" fill="#4f7cff" />
      <rect x="10" y="11" width="2" height="1" fill="#4f7cff" />
      <rect x="7" y="13" width="2" height="2" fill="#9db9ff" />
    </g>
  );
}

function Girl() {
  return (
    <g>
      {/* back hair and pigtails */}
      <rect x="3" y="1" width="10" height="10" fill="#4a2f2a" />
      <rect x="1" y="4" width="2" height="6" fill="#4a2f2a" />
      <rect x="13" y="4" width="2" height="6" fill="#4a2f2a" />
      <rect x="1" y="4" width="2" height="1" fill="#ffd166" />
      <rect x="13" y="4" width="2" height="1" fill="#ffd166" />

      {/* ears + face */}
      <rect x="3" y="6" width="1" height="2" fill="#e8b98a" />
      <rect x="12" y="6" width="1" height="2" fill="#e8b98a" />
      <rect x="4" y="4" width="8" height="7" fill="#f6cfa4" />

      {/* fringe, side locks and clip */}
      <rect x="4" y="2" width="8" height="2" fill="#4a2f2a" />
      <rect x="3" y="4" width="1" height="7" fill="#4a2f2a" />
      <rect x="12" y="4" width="1" height="7" fill="#4a2f2a" />
      <rect x="4" y="3" width="2" height="1" fill="#5b3b31" />
      <rect x="10" y="3" width="2" height="1" fill="#5b3b31" />
      <rect x="10" y="2" width="2" height="1" fill="#ffd166" />

      <Eyes />

      {/* nose, mouth and blush */}
      <rect x="7" y="8" width="2" height="1" fill="#e8b98a" />
      <rect x="7" y="9" width="2" height="1" fill="#b45309" />
      <rect x="4" y="8" width="1" height="1" fill="#f08a9b" />
      <rect x="11" y="8" width="1" height="1" fill="#f08a9b" />

      {/* neck + shirt */}
      <rect x="7" y="10" width="2" height="1" fill="#e8b98a" />
      <rect x="6" y="11" width="4" height="1" fill="#fff7ea" />
      <rect x="3" y="12" width="10" height="4" fill="#e879a8" />
      <rect x="4" y="11" width="2" height="1" fill="#e879a8" />
      <rect x="10" y="11" width="2" height="1" fill="#e879a8" />
      <rect x="5" y="12" width="2" height="1" fill="#fff7ea" />
      <rect x="8" y="12" width="2" height="1" fill="#fff7ea" />
      <rect x="5" y="13" width="5" height="1" fill="#fff7ea" />
      <rect x="6" y="14" width="3" height="1" fill="#fff7ea" />
      <rect x="7" y="15" width="1" height="1" fill="#fff7ea" />
    </g>
  );
}
