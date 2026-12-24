import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

/**
 * Cute anime / kemono-style companion illustration, drawn inline as SVG so it
 * works everywhere without runtime image requests. Each species has four
 * visibly growing forms: the head-to-body ratio, ear/head size, leg length and
 * overall silhouette mature from BABY to ADULT. The palette is shared across
 * forms so a stage change still reads as the same character.
 *
 * The component is pure and safe in Server Components: SVG ids are derived
 * from the species (identical definitions are safe to repeat in a document).
 */

export type PetCharacterPose =
  | "idle"
  | "happy"
  | "talk"
  | "celebrate"
  | "sleeping";

type StageKey = "BABY" | "SMALL" | "TEEN" | "ADULT";

type Metrics = {
  head: { cx: number; cy: number; rx: number; ry: number };
  body: { cx: number; cy: number; rx: number; ry: number };
  eyeDx: number;
  eyeDy: number;
  eyeRx: number;
  eyeRy: number;
  muzzleDy: number;
  muzzleRx: number;
  muzzleRy: number;
  blushDx: number;
  blushDy: number;
  ear: number;
  tail: number;
  legDx: number;
  footY: number;
  footRx: number;
  footRy: number;
  arm: number;
};

const METRICS: Record<StageKey, Metrics> = {
  BABY: {
    head: { cx: 120, cy: 134, rx: 62, ry: 53 },
    body: { cx: 120, cy: 215, rx: 37, ry: 26 },
    eyeDx: 25,
    eyeDy: 5,
    eyeRx: 13.5,
    eyeRy: 17.5,
    muzzleDy: 26,
    muzzleRx: 24,
    muzzleRy: 16,
    blushDx: 43,
    blushDy: 23,
    ear: 0.95,
    tail: 0.8,
    legDx: 21,
    footY: 247,
    footRx: 13,
    footRy: 7.5,
    arm: 10,
  },
  SMALL: {
    head: { cx: 120, cy: 118, rx: 56, ry: 49 },
    body: { cx: 120, cy: 203, rx: 41, ry: 38 },
    eyeDx: 23,
    eyeDy: 4,
    eyeRx: 12.5,
    eyeRy: 16.5,
    muzzleDy: 25,
    muzzleRx: 23,
    muzzleRy: 15,
    blushDx: 38,
    blushDy: 21,
    ear: 1,
    tail: 1,
    legDx: 26,
    footY: 259,
    footRx: 14,
    footRy: 8,
    arm: 11,
  },
  TEEN: {
    head: { cx: 120, cy: 100, rx: 50, ry: 44 },
    body: { cx: 120, cy: 190, rx: 44, ry: 48 },
    eyeDx: 21,
    eyeDy: 3,
    eyeRx: 11.5,
    eyeRy: 15.5,
    muzzleDy: 23,
    muzzleRx: 21,
    muzzleRy: 14,
    blushDx: 34,
    blushDy: 19,
    ear: 1.05,
    tail: 1.18,
    legDx: 30,
    footY: 269,
    footRx: 15,
    footRy: 8.5,
    arm: 12,
  },
  ADULT: {
    head: { cx: 120, cy: 86, rx: 45, ry: 40 },
    body: { cx: 120, cy: 180, rx: 49, ry: 55 },
    eyeDx: 19,
    eyeDy: 2,
    eyeRx: 10.5,
    eyeRy: 14.5,
    muzzleDy: 21,
    muzzleRx: 20,
    muzzleRy: 13,
    blushDx: 31,
    blushDy: 17,
    ear: 1.15,
    tail: 1.35,
    legDx: 35,
    footY: 271,
    footRx: 16,
    footRy: 9,
    arm: 13,
  },
};

type Palette = {
  light: string;
  base: string;
  deep: string;
  belly: string;
  inner: string;
  irisLight: string;
  irisBase: string;
  irisDeep: string;
  nose: string;
  line: string;
};

const PALETTES: Record<PetSpecies, Palette> = {
  DOG: {
    light: "#ffeab2",
    base: "#f6b95e",
    deep: "#dd903c",
    belly: "#fff7e2",
    inner: "#f5a8a2",
    irisLight: "#fde68a",
    irisBase: "#e58b1a",
    irisDeep: "#8f3f12",
    nose: "#422733",
    line: "#4a2b45",
  },
  CAT: {
    light: "#fbf2ff",
    base: "#e6ccff",
    deep: "#b897e6",
    belly: "#fffaf3",
    inner: "#f5a6c6",
    irisLight: "#c4b5fd",
    irisBase: "#7c3aed",
    irisDeep: "#3b2a8f",
    nose: "#e879a0",
    line: "#4a2b45",
  },
};

function effectiveStage(stage: PetStage): StageKey {
  return stage === "MASTER" ? "ADULT" : stage;
}

function fillId(species: PetSpecies, name: string): string {
  return `pc-${species}-${name}`;
}

function CharacterDefs({
  species,
  palette,
}: {
  species: PetSpecies;
  palette: Palette;
}) {
  return (
    <defs>
      <linearGradient
        id={fillId(species, "fur")}
        x1="0"
        y1="20"
        x2="0"
        y2="275"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0" stopColor={palette.light} />
        <stop offset="0.52" stopColor={palette.base} />
        <stop offset="1" stopColor={palette.deep} />
      </linearGradient>
      <linearGradient
        id={fillId(species, "belly")}
        x1="0"
        y1="90"
        x2="0"
        y2="270"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0" stopColor={palette.belly} />
        <stop offset="1" stopColor={palette.light} />
      </linearGradient>
      <radialGradient
        id={fillId(species, "iris")}
        cx="42%"
        cy="30%"
        r="78%"
      >
        <stop offset="0" stopColor={palette.irisLight} />
        <stop offset="0.48" stopColor={palette.irisBase} />
        <stop offset="1" stopColor={palette.irisDeep} />
      </radialGradient>
    </defs>
  );
}

function Eye({
  cx,
  cy,
  rx,
  ry,
  pose,
  species,
  palette,
  lineWidth,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  pose: PetCharacterPose;
  species: PetSpecies;
  palette: Palette;
  lineWidth: number;
}) {
  if (pose === "sleeping") {
    return (
      <g>
        <path
          d={`M ${cx - rx} ${cy + ry * 0.1} Q ${cx} ${cy + ry * 0.85} ${cx + rx} ${cy + ry * 0.1}`}
          fill="none"
          stroke={palette.line}
          strokeWidth={lineWidth}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - rx} ${cy + ry * 0.1} L ${cx - rx - 4} ${cy - 1}`}
          fill="none"
          stroke={palette.line}
          strokeWidth={lineWidth * 0.65}
          strokeLinecap="round"
        />
      </g>
    );
  }

  const sparkle = pose === "celebrate" || pose === "happy";

  return (
    <g>
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="#fffdf8"
        stroke={palette.line}
        strokeWidth={lineWidth * 0.75}
      />
      <ellipse
        cx={cx}
        cy={cy + ry * 0.06}
        rx={rx * 0.8}
        ry={ry * 0.84}
        fill={`url(#${fillId(species, "iris")})`}
      />
      <ellipse
        cx={cx}
        cy={cy + ry * 0.08}
        rx={rx * 0.42}
        ry={ry * 0.56}
        fill="#2b1733"
      />
      <circle
        cx={cx - rx * 0.28}
        cy={cy - ry * 0.34}
        r={rx * (sparkle ? 0.38 : 0.32)}
        fill="#ffffff"
      />
      <circle
        cx={cx + rx * 0.3}
        cy={cy + ry * 0.34}
        r={rx * 0.15}
        fill="#ffffff"
        opacity={0.9}
      />
      {sparkle ? (
        <path
          d={`M ${cx + rx * 0.1} ${cy - ry * 0.55} l 1.8 3.8 3.8 1.8 -3.8 1.8 -1.8 3.8 -1.8 -3.8 -3.8 -1.8 3.8 -1.8 z`}
          fill="#ffffff"
          opacity={0.95}
        />
      ) : null}
      <path
        d={`M ${cx - rx * 1.06} ${cy - ry * 0.66} Q ${cx} ${cy - ry * 1.24} ${cx + rx * 1.06} ${cy - ry * 0.66}`}
        fill="none"
        stroke={palette.line}
        strokeWidth={lineWidth * 0.95}
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - rx * 1.12} ${cy - ry * 0.55} L ${cx - rx * 1.34} ${cy - ry * 0.82}`}
        fill="none"
        stroke={palette.line}
        strokeWidth={lineWidth * 0.6}
        strokeLinecap="round"
      />
    </g>
  );
}

function OpenMouth({
  cx,
  cy,
  width,
  height,
  palette,
  lineWidth,
}: {
  cx: number;
  cy: number;
  width: number;
  height: number;
  palette: Palette;
  lineWidth: number;
}) {
  return (
    <g>
      <path
        d={`M ${cx - width} ${cy - height * 0.25} Q ${cx} ${cy - height * 0.55} ${cx + width} ${cy - height * 0.25} Q ${cx + width * 0.9} ${cy + height} ${cx} ${cy + height * 0.85} Q ${cx - width * 0.9} ${cy + height} ${cx - width} ${cy - height * 0.25} Z`}
        fill="#5a2133"
        stroke={palette.line}
        strokeWidth={lineWidth * 0.72}
        strokeLinejoin="round"
      />
      <ellipse
        cx={cx}
        cy={cy + height * 0.5}
        rx={width * 0.5}
        ry={height * 0.3}
        fill="#f58aa5"
      />
    </g>
  );
}

function IdleMouth({
  cx,
  cy,
  width,
  palette,
  lineWidth,
}: {
  cx: number;
  cy: number;
  width: number;
  palette: Palette;
  lineWidth: number;
}) {
  return (
    <path
      d={`M ${cx - width} ${cy} Q ${cx - width * 0.45} ${cy + width * 0.48} ${cx} ${cy + 1} Q ${cx + width * 0.45} ${cy + width * 0.48} ${cx + width} ${cy}`}
      fill="none"
      stroke={palette.line}
      strokeWidth={lineWidth * 0.72}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Blush({
  head,
  metrics,
}: {
  head: { cx: number; cy: number; rx: number; ry: number };
  metrics: Metrics;
}) {
  const rx = Math.max(6, head.rx * 0.15);
  const ry = Math.max(3.5, head.rx * 0.085);
  return (
    <g opacity={0.55}>
      <ellipse
        cx={head.cx - metrics.blushDx}
        cy={head.cy + metrics.blushDy}
        rx={rx}
        ry={ry}
        fill="#ff7f9e"
      />
      <ellipse
        cx={head.cx + metrics.blushDx}
        cy={head.cy + metrics.blushDy}
        rx={rx}
        ry={ry}
        fill="#ff7f9e"
      />
    </g>
  );
}

function DogCharacter({
  stage,
  pose,
  palette,
}: {
  stage: StageKey;
  pose: PetCharacterPose;
  palette: Palette;
}) {
  const m = METRICS[stage];
  const { head, body } = m;
  const lineW = stage === "BABY" ? 4.4 : 4;
  const fur = `url(#${fillId("DOG", "fur")})`;
  const belly = `url(#${fillId("DOG", "belly")})`;
  const rootId = "DOG";
  const raised = pose === "happy" || pose === "celebrate" || pose === "talk";
  const tailBaseX = body.cx + body.rx * 0.55;
  const tailBaseY = body.cy + body.ry * 0.32;
  const tailTipX = body.cx + body.rx + 28 * m.tail;
  const tailTipY = body.cy - 34 * m.tail;
  const tailWidth = (stage === "BABY" ? 13 : stage === "SMALL" ? 16 : stage === "TEEN" ? 19 : 21) * m.tail;
  const tailD = `M ${tailBaseX} ${tailBaseY} C ${body.cx + body.rx + 24 * m.tail} ${body.cy + body.ry * 0.16}, ${tailTipX + 10 * m.tail} ${tailTipY + 24 * m.tail}, ${tailTipX} ${tailTipY}`;

  const earRx = head.rx * 0.3 * m.ear;
  const earRy = head.ry * 0.76 * m.ear;
  const leftEar = { x: head.cx - head.rx * 0.92, y: head.cy + head.ry * 0.02 };
  const rightEar = { x: head.cx + head.rx * 0.92, y: head.cy + head.ry * 0.02 };

  const muzzleY = head.cy + m.muzzleDy;
  const noseY = muzzleY - m.muzzleRy * 0.24;
  const eyeY = head.cy + m.eyeDy;
  const mouthOpen = pose === "happy" || pose === "celebrate" || pose === "talk";

  return (
    <g>
      {/* fluffy tail */}
      <path
        d={tailD}
        fill="none"
        stroke={palette.line}
        strokeWidth={tailWidth + lineW * 1.5}
        strokeLinecap="round"
      />
      <path
        d={tailD}
        fill="none"
        stroke={fur}
        strokeWidth={tailWidth}
        strokeLinecap="round"
      />
      <circle
        cx={tailTipX}
        cy={tailTipY}
        r={tailWidth * 0.48}
        fill={palette.belly}
        stroke={palette.line}
        strokeWidth={lineW * 0.75}
      />

      {/* legs and paws */}
      {[-1, 1].map((side) => {
        const x = body.cx + side * m.legDx;
        const legTop = body.cy + body.ry * 0.35;
        return (
          <g key={side}>
            <rect
              x={x - (m.footRx * 0.68)}
              y={legTop}
              width={m.footRx * 1.36}
              height={m.footY - legTop}
              rx={m.footRx * 0.68}
              fill={fur}
              stroke={palette.line}
              strokeWidth={lineW}
            />
            <ellipse
              cx={x}
              cy={m.footY}
              rx={m.footRx}
              ry={m.footRy}
              fill={belly}
              stroke={palette.line}
              strokeWidth={lineW}
            />
            <path
              d={`M ${x - m.footRx * 0.34} ${m.footY + 1} q ${m.footRx * 0.16} ${m.footRy * 0.55} 0 ${m.footRy * 0.75} M ${x + m.footRx * 0.34} ${m.footY + 1} q -${m.footRx * 0.16} ${m.footRy * 0.55} 0 ${m.footRy * 0.75}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={lineW * 0.48}
              strokeLinecap="round"
              opacity={0.65}
            />
          </g>
        );
      })}

      {/* body */}
      <ellipse
        cx={body.cx}
        cy={body.cy}
        rx={body.rx}
        ry={body.ry}
        fill={fur}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <ellipse
        cx={body.cx}
        cy={body.cy + body.ry * 0.2}
        rx={body.rx * 0.56}
        ry={body.ry * 0.62}
        fill={belly}
        opacity={0.95}
      />
      {stage === "TEEN" || stage === "ADULT" ? (
        <path
          d={`M ${body.cx - body.rx * 0.62} ${body.cy - body.ry * 0.5} Q ${body.cx - body.rx * 0.34} ${body.cy - body.ry * 0.68} ${body.cx} ${body.cy - body.ry * 0.52} Q ${body.cx + body.rx * 0.34} ${body.cy - body.ry * 0.68} ${body.cx + body.rx * 0.62} ${body.cy - body.ry * 0.5} Q ${body.cx + body.rx * 0.34} ${body.cy - body.ry * 0.28} ${body.cx} ${body.cy - body.ry * 0.38} Q ${body.cx - body.rx * 0.34} ${body.cy - body.ry * 0.28} ${body.cx - body.rx * 0.62} ${body.cy - body.ry * 0.5} Z`}
          fill={belly}
          stroke={palette.line}
          strokeWidth={lineW * 0.72}
          strokeLinejoin="round"
        />
      ) : null}

      {/* arms */}
      {[-1, 1].map((side) => {
        const shoulderX = body.cx + side * body.rx * 0.72;
        const shoulderY = body.cy + body.ry * 0.02;
        const handX = body.cx + side * body.rx * (raised ? 1.08 : 0.96);
        const handY = raised
          ? body.cy - body.ry * 0.22
          : body.cy + body.ry * 0.36;
        const armR = Math.max(6.5, m.arm * 0.72);
        return (
          <g key={side}>
            <path
              d={`M ${shoulderX} ${shoulderY} Q ${body.cx + side * body.rx * 1.05} ${(shoulderY + handY) / 2} ${handX} ${handY}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={m.arm + lineW}
              strokeLinecap="round"
            />
            <path
              d={`M ${shoulderX} ${shoulderY} Q ${body.cx + side * body.rx * 1.05} ${(shoulderY + handY) / 2} ${handX} ${handY}`}
              fill="none"
              stroke={fur}
              strokeWidth={m.arm}
              strokeLinecap="round"
            />
            <circle
              cx={handX}
              cy={handY}
              r={armR}
              fill={belly}
              stroke={palette.line}
              strokeWidth={lineW * 0.82}
            />
          </g>
        );
      })}

      {/* floppy ears */}
      {[-1, 1].map((side) => {
        const ear = side === -1 ? leftEar : rightEar;
        return (
          <g
            key={side}
            transform={`rotate(${side === -1 ? 13 : -13} ${ear.x} ${ear.y})`}
          >
            <ellipse
              cx={ear.x}
              cy={ear.y}
              rx={earRx}
              ry={earRy}
              fill={fur}
              stroke={palette.line}
              strokeWidth={lineW}
            />
            <ellipse
              cx={ear.x}
              cy={ear.y + earRy * 0.1}
              rx={earRx * 0.52}
              ry={earRy * 0.62}
              fill={palette.inner}
              opacity={0.62}
            />
          </g>
        );
      })}

      {/* head */}
      <ellipse
        cx={head.cx}
        cy={head.cy}
        rx={head.rx}
        ry={head.ry}
        fill={fur}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <path
        d={`M ${head.cx - head.rx * 0.58} ${head.cy - head.ry * 0.5} Q ${head.cx - head.rx * 0.28} ${head.cy - head.ry * 0.86} ${head.cx + head.rx * 0.05} ${head.cy - head.ry * 0.82}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={lineW * 1.3}
        strokeLinecap="round"
        opacity={0.28}
      />

      {/* cream face patches */}
      <ellipse
        cx={head.cx - head.rx * 0.52}
        cy={head.cy + head.ry * 0.28}
        rx={head.rx * 0.34}
        ry={head.ry * 0.3}
        fill={belly}
        opacity={0.55}
      />
      <ellipse
        cx={head.cx + head.rx * 0.52}
        cy={head.cy + head.ry * 0.28}
        rx={head.rx * 0.34}
        ry={head.ry * 0.3}
        fill={belly}
        opacity={0.55}
      />

      <Blush head={head} metrics={m} />

      <Eye
        cx={head.cx - m.eyeDx}
        cy={eyeY}
        rx={m.eyeRx}
        ry={m.eyeRy}
        pose={pose}
        species={rootId}
        palette={palette}
        lineWidth={lineW}
      />
      <Eye
        cx={head.cx + m.eyeDx}
        cy={eyeY}
        rx={m.eyeRx}
        ry={m.eyeRy}
        pose={pose}
        species={rootId}
        palette={palette}
        lineWidth={lineW}
      />

      {/* muzzle */}
      <ellipse
        cx={head.cx}
        cy={muzzleY}
        rx={m.muzzleRx}
        ry={m.muzzleRy}
        fill={belly}
        stroke={palette.line}
        strokeWidth={lineW * 0.55}
        strokeOpacity={0.45}
      />
      <ellipse
        cx={head.cx}
        cy={noseY}
        rx={m.muzzleRx * 0.36}
        ry={m.muzzleRy * 0.3}
        fill={palette.nose}
      />
      <ellipse
        cx={head.cx - m.muzzleRx * 0.11}
        cy={noseY - m.muzzleRy * 0.08}
        rx={m.muzzleRx * 0.11}
        ry={m.muzzleRy * 0.08}
        fill="#ffffff"
        opacity={0.55}
      />
      {mouthOpen ? (
        pose === "talk" ? (
          <ellipse
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.36}
            rx={m.muzzleRx * 0.28}
            ry={m.muzzleRy * 0.3}
            fill="#5a2133"
            stroke={palette.line}
            strokeWidth={lineW * 0.65}
          />
        ) : (
          <OpenMouth
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.2}
            width={m.muzzleRx * 0.5}
            height={m.muzzleRy * 0.56}
            palette={palette}
            lineWidth={lineW}
          />
        )
      ) : (
        <g>
          <path
            d={`M ${head.cx} ${noseY + m.muzzleRy * 0.24} L ${head.cx} ${muzzleY + m.muzzleRy * 0.22}`}
            stroke={palette.line}
            strokeWidth={lineW * 0.68}
            strokeLinecap="round"
          />
          <IdleMouth
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.24}
            width={m.muzzleRx * 0.48}
            palette={palette}
            lineWidth={lineW}
          />
        </g>
      )}
      {pose === "sleeping" ? (
        <text
          x={head.cx + head.rx * 0.72}
          y={head.cy - head.ry * 0.68}
          fontSize={stage === "BABY" ? 22 : 19}
          fontWeight={700}
          fill={palette.irisBase}
          opacity={0.9}
        >
          z
        </text>
      ) : null}
    </g>
  );
}

function CatCharacter({
  stage,
  pose,
  palette,
}: {
  stage: StageKey;
  pose: PetCharacterPose;
  palette: Palette;
}) {
  const m = METRICS[stage];
  const { head, body } = m;
  const lineW = stage === "BABY" ? 4.2 : 3.8;
  const fur = `url(#${fillId("CAT", "fur")})`;
  const belly = `url(#${fillId("CAT", "belly")})`;
  const rootId = "CAT";
  const raised = pose === "happy" || pose === "celebrate" || pose === "talk";
  const tailWidth = (stage === "BABY" ? 8 : stage === "SMALL" ? 9.5 : stage === "TEEN" ? 11 : 12) * m.tail;
  const tailBaseX = body.cx - body.rx * 0.55;
  const tailBaseY = body.cy + body.ry * 0.42;
  const tailD = `M ${tailBaseX} ${tailBaseY} C ${body.cx - body.rx - 28 * m.tail} ${body.cy + body.ry * 0.55}, ${body.cx - body.rx - 36 * m.tail} ${body.cy - 22 * m.tail}, ${body.cx - body.rx - 20 * m.tail} ${body.cy - 46 * m.tail}`;
  const tailTipX = body.cx - body.rx - 20 * m.tail;
  const tailTipY = body.cy - 46 * m.tail;

  const earHeight = head.ry * 0.72 * m.ear;
  const muzzleY = head.cy + m.muzzleDy;
  const noseY = muzzleY - m.muzzleRy * 0.22;
  const eyeY = head.cy + m.eyeDy;
  const mouthOpen = pose === "happy" || pose === "celebrate" || pose === "talk";

  const earPath = (side: -1 | 1) => {
    const innerBaseX = head.cx + side * head.rx * 0.2;
    const innerBaseY = head.cy - head.ry * 0.7;
    const tipX = head.cx + side * head.rx * 0.74;
    const tipY = head.cy - head.ry - earHeight;
    const outerBaseX = head.cx + side * head.rx * 1.02;
    const outerBaseY = head.cy - head.ry * 0.1;
    return `M ${innerBaseX} ${innerBaseY} L ${tipX} ${tipY} L ${outerBaseX} ${outerBaseY} Z`;
  };
  const innerEarPath = (side: -1 | 1) => {
    const innerBaseX = head.cx + side * head.rx * 0.34;
    const innerBaseY = head.cy - head.ry * 0.62;
    const tipX = head.cx + side * head.rx * 0.66;
    const tipY = head.cy - head.ry - earHeight * 0.5;
    const outerBaseX = head.cx + side * head.rx * 0.82;
    const outerBaseY = head.cy - head.ry * 0.24;
    return `M ${innerBaseX} ${innerBaseY} L ${tipX} ${tipY} L ${outerBaseX} ${outerBaseY} Z`;
  };

  return (
    <g>
      {/* long tail */}
      <path
        d={tailD}
        fill="none"
        stroke={palette.line}
        strokeWidth={tailWidth + lineW * 1.4}
        strokeLinecap="round"
      />
      <path
        d={tailD}
        fill="none"
        stroke={fur}
        strokeWidth={tailWidth}
        strokeLinecap="round"
      />
      <circle
        cx={tailTipX}
        cy={tailTipY}
        r={tailWidth * 0.56}
        fill={belly}
        stroke={palette.line}
        strokeWidth={lineW * 0.7}
      />

      {/* legs and paws */}
      {[-1, 1].map((side) => {
        const x = body.cx + side * m.legDx;
        const legTop = body.cy + body.ry * 0.35;
        return (
          <g key={side}>
            <rect
              x={x - m.footRx * 0.62}
              y={legTop}
              width={m.footRx * 1.24}
              height={m.footY - legTop}
              rx={m.footRx * 0.62}
              fill={fur}
              stroke={palette.line}
              strokeWidth={lineW}
            />
            <ellipse
              cx={x}
              cy={m.footY}
              rx={m.footRx}
              ry={m.footRy}
              fill={belly}
              stroke={palette.line}
              strokeWidth={lineW}
            />
            <path
              d={`M ${x - m.footRx * 0.3} ${m.footY + 1} q ${m.footRx * 0.15} ${m.footRy * 0.55} 0 ${m.footRy * 0.72} M ${x + m.footRx * 0.3} ${m.footY + 1} q -${m.footRx * 0.15} ${m.footRy * 0.55} 0 ${m.footRy * 0.72}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={lineW * 0.45}
              strokeLinecap="round"
              opacity={0.6}
            />
          </g>
        );
      })}

      {/* body */}
      <ellipse
        cx={body.cx}
        cy={body.cy}
        rx={body.rx}
        ry={body.ry}
        fill={fur}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <ellipse
        cx={body.cx}
        cy={body.cy + body.ry * 0.2}
        rx={body.rx * 0.54}
        ry={body.ry * 0.6}
        fill={belly}
        opacity={0.92}
      />
      {stage === "TEEN" || stage === "ADULT" ? (
        <path
          d={`M ${body.cx - body.rx * 0.46} ${body.cy - body.ry * 0.52} Q ${body.cx} ${body.cy - body.ry * 0.7} ${body.cx + body.rx * 0.46} ${body.cy - body.ry * 0.52} Q ${body.cx + body.rx * 0.22} ${body.cy - body.ry * 0.24} ${body.cx} ${body.cy - body.ry * 0.34} Q ${body.cx - body.rx * 0.22} ${body.cy - body.ry * 0.24} ${body.cx - body.rx * 0.46} ${body.cy - body.ry * 0.52} Z`}
          fill={belly}
          stroke={palette.line}
          strokeWidth={lineW * 0.7}
          strokeLinejoin="round"
        />
      ) : null}

      {/* arms */}
      {[-1, 1].map((side) => {
        const shoulderX = body.cx + side * body.rx * 0.72;
        const shoulderY = body.cy + body.ry * 0.02;
        const handX = body.cx + side * body.rx * (raised ? 1.08 : 0.96);
        const handY = raised
          ? body.cy - body.ry * 0.24
          : body.cy + body.ry * 0.36;
        const armR = Math.max(6, m.arm * 0.68);
        return (
          <g key={side}>
            <path
              d={`M ${shoulderX} ${shoulderY} Q ${body.cx + side * body.rx * 1.05} ${(shoulderY + handY) / 2} ${handX} ${handY}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={m.arm + lineW}
              strokeLinecap="round"
            />
            <path
              d={`M ${shoulderX} ${shoulderY} Q ${body.cx + side * body.rx * 1.05} ${(shoulderY + handY) / 2} ${handX} ${handY}`}
              fill="none"
              stroke={fur}
              strokeWidth={m.arm}
              strokeLinecap="round"
            />
            <circle
              cx={handX}
              cy={handY}
              r={armR}
              fill={belly}
              stroke={palette.line}
              strokeWidth={lineW * 0.82}
            />
          </g>
        );
      })}

      {/* pointed ears */}
      {([-1, 1] as const).map((side) => (
        <g key={side}>
          <path
            d={earPath(side)}
            fill={fur}
            stroke={palette.line}
            strokeWidth={lineW}
            strokeLinejoin="round"
          />
          <path d={innerEarPath(side)} fill={palette.inner} opacity={0.72} />
          {stage === "ADULT" ? (
            <path
              d={`M ${head.cx + side * head.rx * 0.74} ${head.cy - head.ry - earHeight - 1} l ${side * 4} -8 M ${head.cx + side * head.rx * 0.68} ${head.cy - head.ry - earHeight + 2} l ${side * 1} -9`}
              fill="none"
              stroke={palette.line}
              strokeWidth={2}
              strokeLinecap="round"
            />
          ) : null}
        </g>
      ))}

      {/* head */}
      <ellipse
        cx={head.cx}
        cy={head.cy}
        rx={head.rx}
        ry={head.ry}
        fill={fur}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <path
        d={`M ${head.cx - head.rx * 0.56} ${head.cy - head.ry * 0.5} Q ${head.cx - head.rx * 0.26} ${head.cy - head.ry * 0.86} ${head.cx + head.rx * 0.06} ${head.cy - head.ry * 0.82}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={lineW * 1.3}
        strokeLinecap="round"
        opacity={0.36}
      />

      {/* lilac tabby ear-side patches */}
      <ellipse
        cx={head.cx - head.rx * 0.5}
        cy={head.cy - head.ry * 0.36}
        rx={head.rx * 0.24}
        ry={head.ry * 0.2}
        fill={palette.deep}
        opacity={0.35}
      />
      <ellipse
        cx={head.cx + head.rx * 0.5}
        cy={head.cy - head.ry * 0.36}
        rx={head.rx * 0.24}
        ry={head.ry * 0.2}
        fill={palette.deep}
        opacity={0.35}
      />

      <Blush head={head} metrics={m} />

      <Eye
        cx={head.cx - m.eyeDx}
        cy={eyeY}
        rx={m.eyeRx}
        ry={m.eyeRy}
        pose={pose}
        species={rootId}
        palette={palette}
        lineWidth={lineW}
      />
      <Eye
        cx={head.cx + m.eyeDx}
        cy={eyeY}
        rx={m.eyeRx}
        ry={m.eyeRy}
        pose={pose}
        species={rootId}
        palette={palette}
        lineWidth={lineW}
      />

      {/* muzzle pads + nose */}
      <ellipse
        cx={head.cx - m.muzzleRx * 0.38}
        cy={muzzleY}
        rx={m.muzzleRx * 0.52}
        ry={m.muzzleRy * 0.7}
        fill={belly}
        opacity={0.95}
      />
      <ellipse
        cx={head.cx + m.muzzleRx * 0.38}
        cy={muzzleY}
        rx={m.muzzleRx * 0.52}
        ry={m.muzzleRy * 0.7}
        fill={belly}
        opacity={0.95}
      />
      <path
        d={`M ${head.cx - m.muzzleRx * 0.22} ${noseY} Q ${head.cx} ${noseY - m.muzzleRy * 0.2} ${head.cx + m.muzzleRx * 0.22} ${noseY} Q ${head.cx} ${noseY + m.muzzleRy * 0.46} ${head.cx - m.muzzleRx * 0.22} ${noseY} Z`}
        fill={palette.nose}
        stroke={palette.line}
        strokeWidth={lineW * 0.45}
      />
      <ellipse
        cx={head.cx - m.muzzleRx * 0.07}
        cy={noseY - m.muzzleRy * 0.02}
        rx={m.muzzleRx * 0.08}
        ry={m.muzzleRy * 0.07}
        fill="#ffffff"
        opacity={0.65}
      />

      {mouthOpen ? (
        pose === "talk" ? (
          <ellipse
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.34}
            rx={m.muzzleRx * 0.26}
            ry={m.muzzleRy * 0.3}
            fill="#5a2133"
            stroke={palette.line}
            strokeWidth={lineW * 0.65}
          />
        ) : (
          <OpenMouth
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.22}
            width={m.muzzleRx * 0.48}
            height={m.muzzleRy * 0.55}
            palette={palette}
            lineWidth={lineW}
          />
        )
      ) : (
        <g>
          <path
            d={`M ${head.cx} ${noseY + m.muzzleRy * 0.38} L ${head.cx} ${muzzleY + m.muzzleRy * 0.2}`}
            stroke={palette.line}
            strokeWidth={lineW * 0.62}
            strokeLinecap="round"
          />
          <IdleMouth
            cx={head.cx}
            cy={muzzleY + m.muzzleRy * 0.2}
            width={m.muzzleRx * 0.42}
            palette={palette}
            lineWidth={lineW}
          />
        </g>
      )}

      {/* whiskers */}
      <g
        fill="none"
        stroke={palette.line}
        strokeWidth={Math.max(1.4, lineW * 0.42)}
        strokeLinecap="round"
        opacity={0.68}
      >
        {[-1, 1].map((side) => {
          const startX = head.cx + side * m.muzzleRx * 0.72;
          const endX = head.cx + side * (head.rx + 17);
          return (
            <g key={side}>
              <path
                d={`M ${startX} ${muzzleY - m.muzzleRy * 0.18} Q ${(startX + endX) / 2} ${muzzleY - m.muzzleRy * 0.55} ${endX} ${muzzleY - m.muzzleRy * 0.7}`}
              />
              <path
                d={`M ${startX} ${muzzleY + m.muzzleRy * 0.12} L ${endX + side * 3} ${muzzleY + m.muzzleRy * 0.35}`}
              />
            </g>
          );
        })}
      </g>

      {pose === "sleeping" ? (
        <text
          x={head.cx + head.rx * 0.72}
          y={head.cy - head.ry * 0.68}
          fontSize={stage === "BABY" ? 22 : 19}
          fontWeight={700}
          fill={palette.irisBase}
          opacity={0.9}
        >
          z
        </text>
      ) : null}
    </g>
  );
}

export function PetCharacter({
  species,
  stage,
  pose = "idle",
  className = "",
  width,
  height,
  label,
  title,
  decorative = false,
}: {
  species: PetSpecies;
  stage: PetStage;
  pose?: PetCharacterPose;
  className?: string;
  /** Explicit SVG dimensions are required by rasterizers such as Satori. */
  width?: number | string;
  height?: number | string;
  label?: string;
  title?: string;
  decorative?: boolean;
}) {
  const stageKey = effectiveStage(stage);
  const palette = PALETTES[species];
  const meta = PET_SPECIES_META[species];
  const stageLabel = PET_STAGE_META[stage].label;
  const aria = label ?? meta.label;
  const heading = title ?? `${meta.label} — ${stageLabel}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 280"
      width={width}
      height={height}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : aria}
      aria-hidden={decorative ? true : undefined}
      data-pet-character={species}
      data-pet-stage={stageKey}
      data-pet-pose={pose}
      className={className}
    >
      {decorative ? null : <title>{heading}</title>}
      <CharacterDefs species={species} palette={palette} />
      {species === "DOG" ? (
        <DogCharacter stage={stageKey} pose={pose} palette={palette} />
      ) : (
        <CatCharacter stage={stageKey} pose={pose} palette={palette} />
      )}
    </svg>
  );
}
