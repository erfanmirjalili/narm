import { PET_SPECIES_META, type PetSpecies } from "@/domain/pet";

/**
 * Inline pixel-art companions for the corner panel. Every species shares one
 * 48×40 grid so the three choices look the same size. Faces and limbs change
 * with the pose; there are no images, GIFs or animation libraries, and the
 * whole thing respects `prefers-reduced-motion` through CSS.
 */

export type PixelPetPose = "idle" | "happy" | "sleeping";

export function PixelPet({
  species,
  pose = "idle",
  className = "",
  label,
}: {
  species: PetSpecies;
  pose?: PixelPetPose;
  className?: string;
  label?: string;
}) {
  const alt =
    label ??
    `${PET_SPECIES_META[species].label}${pose === "sleeping" ? "، خوابیده" : ""}`;

  return (
    <svg
      viewBox="0 0 48 40"
      role="img"
      aria-label={alt}
      shapeRendering="crispEdges"
      className={className}
    >
      {species === "CRAB" ? (
        <Crab pose={pose} />
      ) : species === "CAT" ? (
        <Cat pose={pose} />
      ) : (
        <Dog pose={pose} />
      )}
    </svg>
  );
}

function Crab({ pose }: { pose: PixelPetPose }) {
  const happy = pose === "happy";
  const sleeping = pose === "sleeping";
  const clawY = happy ? 9 : sleeping ? 17 : 13;
  const eyeY = sleeping ? 10 : 7;

  return (
    <g>
      <rect x="8" y="33" width="32" height="3" fill="#000000" opacity=".25" />
      <g fill="#b91c1c">
        <rect x="8" y="29" width="3" height="5" />
        <rect x="13" y="31" width="3" height="4" />
        <rect x="32" y="31" width="3" height="4" />
        <rect x="37" y="29" width="3" height="5" />
        <rect x="18" y="32" width="3" height="3" />
        <rect x="27" y="32" width="3" height="3" />
        <rect x="7" y="19" width="5" height="4" />
        <rect x="36" y="19" width="5" height="4" />
      </g>

      <g fill="#ef4444">
        <rect x="2" y={clawY} width="8" height="6" />
        <rect x="3" y={clawY - 3} width="4" height="4" />
        <rect x="8" y={clawY + 2} width="3" height="2" fill="#b91c1c" />
        <rect x="38" y={clawY} width="8" height="6" />
        <rect x="41" y={clawY - 3} width="4" height="4" />
        <rect x="37" y={clawY + 2} width="3" height="2" fill="#b91c1c" />
      </g>

      <rect x="10" y="16" width="28" height="7" fill="#ef4444" />
      <rect x="13" y="23" width="22" height="6" fill="#ef4444" />
      <rect x="16" y="29" width="16" height="3" fill="#b91c1c" />
      <rect x="14" y="13" width="5" height="4" fill="#ef4444" />
      <rect x="25" y="12" width="4" height="5" fill="#ef4444" />
      <rect x="32" y="14" width="4" height="3" fill="#ef4444" />
      <rect x="18" y="19" width="12" height="7" fill="#f87171" />

      <rect x="15" y="9" width="3" height="6" fill="#b91c1c" />
      <rect x="30" y="9" width="3" height="6" fill="#b91c1c" />

      {sleeping ? (
        <g fill="#451a1a">
          <rect x="14" y="11" width="5" height="1" />
          <rect x="29" y="11" width="5" height="1" />
        </g>
      ) : (
        <g>
          <rect x="15" y={eyeY} width="3" height="3" fill="#2a0a0a" />
          <rect x="30" y={eyeY} width="3" height="3" fill="#2a0a0a" />
          <rect x="15" y={eyeY} width="1" height="1" fill="#fecaca" />
          <rect x="30" y={eyeY} width="1" height="1" fill="#fecaca" />
        </g>
      )}

      {sleeping ? (
        <rect x="22" y="24" width="4" height="1" fill="#7f1d1d" />
      ) : happy ? (
        <g>
          <rect x="20" y="23" width="8" height="2" fill="#7f1d1d" />
          <rect x="22" y="25" width="4" height="1" fill="#fca5a5" />
        </g>
      ) : (
        <rect x="21" y="24" width="6" height="1" fill="#7f1d1d" />
      )}

      {happy ? (
        <g fill="#fca5a5">
          <rect x="16" y="21" width="3" height="2" />
          <rect x="29" y="21" width="3" height="2" />
        </g>
      ) : null}
    </g>
  );
}

function Dog({ pose }: { pose: PixelPetPose }) {
  const happy = pose === "happy";
  const sleeping = pose === "sleeping";

  return (
    <g>
      <rect x="9" y="34" width="31" height="3" fill="#000000" opacity=".22" />

      <g fill="#8a5a2b">
        <rect x="37" y={happy ? 18 : 23} width="4" height="9" />
        <rect x="40" y={happy ? 14 : 20} width="3" height="7" />
        <rect x="42" y={happy ? 10 : 17} width="3" height="5" />
      </g>

      <rect x="14" y="19" width="21" height="14" fill="#d9a066" />
      <rect x="18" y="21" width="9" height="10" fill="#f2cf9b" />
      <rect x="31" y="29" width="5" height="5" fill="#8a5a2b" />
      <rect x="15" y="31" width="4" height="4" fill="#8a5a2b" />
      <rect x="23" y="31" width="4" height="4" fill="#8a5a2b" />

      <rect
        x="12"
        y={sleeping ? 10 : 8}
        width="24"
        height="13"
        fill="#d9a066"
      />
      <rect x="15" y="19" width="18" height="3" fill="#d9a066" />

      <g fill="#8a5a2b">
        <rect x="8" y={sleeping ? 10 : 6} width="5" height="11" />
        <rect x="35" y={sleeping ? 10 : 6} width="5" height="11" />
      </g>
      <g fill="#6f4620">
        <rect x="9" y={sleeping ? 12 : 8} width="3" height="7" />
        <rect x="36" y={sleeping ? 12 : 8} width="3" height="7" />
      </g>

      <rect x="19" y="16" width="11" height="6" fill="#f2cf9b" />
      <rect x="23" y="15" width="4" height="3" fill="#1f140c" />

      {sleeping ? (
        <g fill="#3a2413">
          <rect x="16" y="13" width="4" height="1" />
          <rect x="29" y="13" width="4" height="1" />
        </g>
      ) : (
        <g fill="#1f140c">
          <rect x="17" y="12" width="2" height="2" />
          <rect x="29" y="12" width="2" height="2" />
        </g>
      )}

      {sleeping ? null : happy ? (
        <g>
          <rect x="21" y="19" width="6" height="2" fill="#3a2413" />
          <rect x="23" y="21" width="3" height="1" fill="#f87171" />
        </g>
      ) : (
        <rect x="23" y="19" width="3" height="1" fill="#3a2413" />
      )}

      <rect x="16" y="19" width="16" height="2" fill="#ef4444" />
    </g>
  );
}

function Cat({ pose }: { pose: PixelPetPose }) {
  const happy = pose === "happy";
  const sleeping = pose === "sleeping";

  return (
    <g>
      <rect x="9" y="34" width="31" height="3" fill="#000000" opacity=".22" />

      <g fill="#5b6678">
        <rect x="36" y={happy ? 18 : 23} width="4" height="9" />
        <rect x="39" y={happy ? 14 : 20} width="3" height="7" />
        <rect x="41" y={happy ? 10 : 17} width="3" height="5" />
      </g>

      <rect x="14" y="18" width="20" height="15" fill="#9aa7bd" />
      <rect x="18" y="20" width="9" height="10" fill="#d7deea" />
      <rect x="30" y="28" width="5" height="6" fill="#5b6678" />
      <rect x="15" y="31" width="4" height="4" fill="#5b6678" />
      <rect x="23" y="31" width="4" height="4" fill="#5b6678" />

      <rect
        x="13"
        y={sleeping ? 9 : 7}
        width="22"
        height="13"
        fill="#9aa7bd"
      />

      <g fill="#5b6678">
        <rect x="12" y={sleeping ? 3 : 1} width="6" height="8" />
        <rect x="30" y={sleeping ? 3 : 1} width="6" height="8" />
      </g>
      <g fill="#f9a8d4">
        <rect x="14" y={sleeping ? 5 : 3} width="2" height="4" />
        <rect x="32" y={sleeping ? 5 : 3} width="2" height="4" />
      </g>

      <rect x="19" y="15" width="10" height="5" fill="#d7deea" />
      <rect x="23" y="15" width="3" height="2" fill="#f9a8d4" />

      {sleeping ? (
        <g fill="#2f3745">
          <rect x="17" y="12" width="4" height="1" />
          <rect x="28" y="12" width="4" height="1" />
        </g>
      ) : (
        <g>
          <rect x="17" y="11" width="3" height="3" fill="#34d399" />
          <rect x="28" y="11" width="3" height="3" fill="#34d399" />
          <rect x="18" y="12" width="1" height="2" fill="#0f172a" />
          <rect x="29" y="12" width="1" height="2" fill="#0f172a" />
        </g>
      )}

      {sleeping ? null : happy ? (
        <rect x="21" y="18" width="6" height="1" fill="#2f3745" />
      ) : (
        <rect x="22" y="18" width="4" height="1" fill="#2f3745" />
      )}

      <g fill="#d7deea">
        <rect x="14" y="16" width="4" height="1" />
        <rect x="30" y="16" width="4" height="1" />
      </g>
    </g>
  );
}

/** Small pixel heart for the streak row; an empty one stays visible at 0. */
export function PixelHeart({ filled }: { filled: boolean }) {
  const color = filled ? "#ff4b5c" : "#7e8b9e";
  return (
    <svg
      viewBox="0 0 9 8"
      width="10"
      height="9"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g fill={color}>
        <rect x="1" y="0" width="3" height="2" />
        <rect x="5" y="0" width="3" height="2" />
        <rect x="0" y="2" width="9" height="2" />
        <rect x="1" y="4" width="7" height="1" />
        <rect x="2" y="5" width="5" height="1" />
        <rect x="3" y="6" width="3" height="1" />
        <rect x="4" y="7" width="1" height="1" />
      </g>
      {filled ? (
        <rect x="1" y="1" width="1" height="1" fill="#ff9aa5" />
      ) : null}
    </svg>
  );
}
