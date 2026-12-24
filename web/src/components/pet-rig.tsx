import type { CSSProperties } from "react";
import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

/**
 * Vector rig for the study companion. Every visible part (tail, ears, arms,
 * eyes, mouth layers, accessories) is a separate SVG group so CSS keyframes can
 * bring the pet to life without a browser animation library. The rig is pure
 * and safe in Server Components: gradients use stable per-species ids.
 */

export type PetRigMood = "idle" | "happy" | "celebrate" | "warm" | "sleeping";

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

const STAGE_ORDER: readonly StageKey[] = ["BABY", "SMALL", "TEEN", "ADULT"];

const METRICS: Record<StageKey, Metrics> = {
  BABY: {
    head: { cx: 120, cy: 118, rx: 58, ry: 50 },
    body: { cx: 120, cy: 200, rx: 35, ry: 32 },
    eyeDx: 24,
    eyeDy: 3,
    eyeRx: 12.5,
    eyeRy: 15,
    muzzleDy: 27,
    muzzleRx: 25,
    muzzleRy: 16,
    blushDx: 42,
    blushDy: 24,
    ear: 0.9,
    tail: 0.78,
    legDx: 20,
    footY: 267,
    footRx: 14.5,
    footRy: 7.5,
    arm: 7.4,
  },
  SMALL: {
    head: { cx: 120, cy: 105, rx: 54, ry: 47 },
    body: { cx: 120, cy: 193, rx: 39, ry: 40 },
    eyeDx: 22,
    eyeDy: 3,
    eyeRx: 11.5,
    eyeRy: 14.5,
    muzzleDy: 25,
    muzzleRx: 23.5,
    muzzleRy: 15.2,
    blushDx: 39,
    blushDy: 22,
    ear: 1,
    tail: 0.94,
    legDx: 25,
    footY: 274,
    footRx: 15.5,
    footRy: 8.2,
    arm: 8.2,
  },
  TEEN: {
    head: { cx: 120, cy: 93, rx: 49, ry: 43 },
    body: { cx: 120, cy: 187, rx: 43, ry: 50 },
    eyeDx: 20,
    eyeDy: 3,
    eyeRx: 10.5,
    eyeRy: 13.8,
    muzzleDy: 22,
    muzzleRx: 21.5,
    muzzleRy: 14,
    blushDx: 35,
    blushDy: 20,
    ear: 1.07,
    tail: 1.08,
    legDx: 29,
    footY: 277,
    footRx: 16.5,
    footRy: 8.7,
    arm: 8.8,
  },
  ADULT: {
    head: { cx: 120, cy: 86, rx: 46, ry: 40 },
    body: { cx: 120, cy: 184, rx: 47, ry: 57 },
    eyeDx: 18.5,
    eyeDy: 3,
    eyeRx: 10,
    eyeRy: 13,
    muzzleDy: 20,
    muzzleRx: 20.5,
    muzzleRy: 13.2,
    blushDx: 33,
    blushDy: 18.5,
    ear: 1.14,
    tail: 1.22,
    legDx: 32,
    footY: 279,
    footRx: 17.5,
    footRy: 9.2,
    arm: 9.2,
  },
};

type Palette = {
  light: string;
  base: string;
  deep: string;
  stripe: string;
  belly: string;
  inner: string;
  line: string;
  eyeLight: string;
  eyeBase: string;
  eyeDeep: string;
  nose: string;
  mouth: string;
  tongue: string;
  accessory: string;
  accessoryDeep: string;
  accent: string;
  bag: string;
  bagDeep: string;
  strap: string;
  book: string;
  bookDeep: string;
  page: string;
};

const PALETTES: Record<PetSpecies, Palette> = {
  CAT: {
    light: "#ffd391",
    base: "#f7aa50",
    deep: "#df7e2f",
    stripe: "#c46422",
    belly: "#fff6e5",
    inner: "#f7a49e",
    line: "#4a2c2a",
    eyeLight: "#d9f99d",
    eyeBase: "#7dbb51",
    eyeDeep: "#2f6b3c",
    nose: "#e98595",
    mouth: "#5b2333",
    tongue: "#f58aa5",
    accessory: "#2f9d94",
    accessoryDeep: "#1f7a73",
    accent: "#f6c84c",
    bag: "#c58a54",
    bagDeep: "#996136",
    strap: "#855534",
    book: "#4f7fd8",
    bookDeep: "#3159a8",
    page: "#fff4da",
  },
  DOG: {
    light: "#ffe4a9",
    base: "#f4be62",
    deep: "#dc963b",
    stripe: "#c6812b",
    belly: "#fff8e8",
    inner: "#f4a39d",
    line: "#472b2c",
    eyeLight: "#f3c58b",
    eyeBase: "#a86a32",
    eyeDeep: "#4a2a18",
    nose: "#3f2426",
    mouth: "#54202b",
    tongue: "#f58aa5",
    accessory: "#d95550",
    accessoryDeep: "#b13b3e",
    accent: "#f6c84c",
    bag: "#4f9b8d",
    bagDeep: "#347367",
    strap: "#8b5a3c",
    book: "#4f7fd8",
    bookDeep: "#3159a8",
    page: "#fff4da",
  },
};

function effectiveStage(stage: PetStage): StageKey {
  return stage === "MASTER" ? "ADULT" : stage;
}

function origin(x: number, y: number): CSSProperties {
  return { transformBox: "view-box", transformOrigin: `${x}px ${y}px` };
}

function RigDefs({ species, palette }: { species: PetSpecies; palette: Palette }) {
  return (
    <defs>
      <linearGradient
        id={`pr-${species}-fur`}
        x1="0"
        y1="10"
        x2="0"
        y2="288"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0" stopColor={palette.light} />
        <stop offset="0.55" stopColor={palette.base} />
        <stop offset="1" stopColor={palette.deep} />
      </linearGradient>
      <linearGradient
        id={`pr-${species}-belly`}
        x1="0"
        y1="120"
        x2="0"
        y2="290"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0" stopColor={palette.belly} />
        <stop offset="1" stopColor={palette.light} />
      </linearGradient>
      <radialGradient id={`pr-${species}-iris`} cx="42%" cy="30%" r="78%">
        <stop offset="0" stopColor={palette.eyeLight} />
        <stop offset="0.5" stopColor={palette.eyeBase} />
        <stop offset="1" stopColor={palette.eyeDeep} />
      </radialGradient>
      <radialGradient id="pr-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#24161a" stopOpacity="0.3" />
        <stop offset="1" stopColor="#24161a" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function Eyes({
  species,
  mood,
  cx,
  eyeY,
  m,
  palette,
  fur,
  iris,
  lineW,
  blinkStyle,
}: {
  species: PetSpecies;
  mood: PetRigMood;
  cx: number;
  eyeY: number;
  m: Metrics;
  palette: Palette;
  fur: string;
  iris: string;
  lineW: number;
  blinkStyle: CSSProperties;
}) {
  const eyes = [cx - m.eyeDx, cx + m.eyeDx];
  const { eyeRx: rx, eyeRy: ry } = m;

  const closedPatch = (x: number, key: string) => (
    <g key={key}>
      <ellipse cx={x} cy={eyeY} rx={rx + 2.4} ry={ry + 2} fill={fur} />
      <path
        d={`M ${x - rx * 0.95} ${eyeY + ry * 0.05} Q ${x} ${eyeY + ry * 0.62} ${x + rx * 0.95} ${eyeY + ry * 0.05}`}
        fill="none"
        stroke={palette.line}
        strokeWidth={lineW * 0.9}
        strokeLinecap="round"
      />
    </g>
  );

  if (mood === "sleeping") {
    return (
      <g className="pet-rig-eyes-closed">
        {eyes.map((x, i) => closedPatch(x, `closed-${i}`))}
      </g>
    );
  }

  const sparkle = mood === "celebrate" || mood === "happy";
  const pupilRx = rx * (species === "CAT" ? 0.24 : 0.4);
  const pupilRy = ry * (species === "CAT" ? 0.58 : 0.5);

  return (
    <>
      <g className="pet-rig-eyes-open">
        {eyes.map((x, i) => (
          <g key={`open-${i}`}>
            <ellipse
              cx={x}
              cy={eyeY}
              rx={rx}
              ry={ry}
              fill="#fffdf8"
              stroke={palette.line}
              strokeWidth={lineW * 0.74}
            />
            <ellipse
              cx={x}
              cy={eyeY + ry * 0.05}
              rx={rx * 0.82}
              ry={ry * 0.86}
              fill={iris}
            />
            <ellipse
              cx={x}
              cy={eyeY + ry * 0.08}
              rx={pupilRx}
              ry={pupilRy}
              fill="#2b1b20"
            />
            <circle
              cx={x - rx * 0.28}
              cy={eyeY - ry * 0.35}
              r={rx * (sparkle ? 0.38 : 0.32)}
              fill="#ffffff"
            />
            <circle
              cx={x + rx * 0.3}
              cy={eyeY + ry * 0.36}
              r={rx * 0.15}
              fill="#ffffff"
              opacity={0.9}
            />
            {sparkle ? (
              <path
                d={`M ${x + rx * 0.05} ${eyeY - ry * 0.68} l 1.7 3.6 3.6 1.7 -3.6 1.7 -1.7 3.6 -1.7 -3.6 -3.6 -1.7 3.6 -1.7 z`}
                fill="#ffffff"
                opacity={0.95}
              />
            ) : null}
            <path
              d={`M ${x - rx * 1.04} ${eyeY - ry * 0.62} Q ${x} ${eyeY - ry * 1.22} ${x + rx * 1.04} ${eyeY - ry * 0.62}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={lineW * 0.92}
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>
      <g className="pet-rig-blink" style={blinkStyle}>
        {eyes.map((x, i) => closedPatch(x, `blink-${i}`))}
      </g>
    </>
  );
}

function Mouth({
  cx,
  mouthY,
  m,
  palette,
  mood,
  lineW,
  speaking,
}: {
  cx: number;
  mouthY: number;
  m: Metrics;
  palette: Palette;
  mood: PetRigMood;
  lineW: number;
  speaking: boolean;
}) {
  const isOpen = mood === "happy" || mood === "celebrate";
  const cheer = mood === "celebrate";
  const width = m.muzzleRx * (cheer ? 0.58 : 0.5);
  const height = m.muzzleRy * (cheer ? 0.64 : 0.52);
  const smileW = m.muzzleRx * (mood === "warm" ? 0.36 : 0.42);
  const smileH = m.muzzleRy * 0.34;

  const talkMouth = (w: number, h: number) => {
    const ty = mouthY + m.muzzleRy * 0.12;
    return (
      <>
        <path
          d={`M ${cx - w} ${ty - h * 0.18} Q ${cx} ${ty - h * 0.48} ${cx + w} ${ty - h * 0.18} Q ${cx + w * 0.88} ${ty + h} ${cx} ${ty + h * 0.86} Q ${cx - w * 0.88} ${ty + h} ${cx - w} ${ty - h * 0.18} Z`}
          fill={palette.mouth}
          stroke={palette.line}
          strokeWidth={lineW * 0.65}
          strokeLinejoin="round"
        />
        <ellipse
          cx={cx}
          cy={ty + h * 0.48}
          rx={w * 0.5}
          ry={h * 0.27}
          fill={palette.tongue}
        />
      </>
    );
  };

  return (
    <g>
      <g className="pet-rig-mouth-base">
        {isOpen ? (
          <>
            <path
              d={`M ${cx - width} ${mouthY - height * 0.15} Q ${cx} ${mouthY - height * 0.42} ${cx + width} ${mouthY - height * 0.15} Q ${cx + width * 0.86} ${mouthY + height} ${cx} ${mouthY + height * 0.88} Q ${cx - width * 0.86} ${mouthY + height} ${cx - width} ${mouthY - height * 0.15} Z`}
              fill={palette.mouth}
              stroke={palette.line}
              strokeWidth={lineW * 0.72}
              strokeLinejoin="round"
            />
            <ellipse
              cx={cx}
              cy={mouthY + height * 0.52}
              rx={width * 0.52}
              ry={height * 0.28}
              fill={palette.tongue}
            />
          </>
        ) : (
          <>
            <path
              d={`M ${cx} ${mouthY} Q ${cx - smileW * 0.55} ${mouthY + smileH} ${cx - smileW} ${mouthY + 0.5}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={lineW * 0.72}
              strokeLinecap="round"
            />
            <path
              d={`M ${cx} ${mouthY} Q ${cx + smileW * 0.55} ${mouthY + smileH} ${cx + smileW} ${mouthY + 0.5}`}
              fill="none"
              stroke={palette.line}
              strokeWidth={lineW * 0.72}
              strokeLinecap="round"
            />
          </>
        )}
      </g>
      {speaking ? (
        <>
          <g className="pet-rig-mouth-talk pet-rig-mouth-a">
            {talkMouth(m.muzzleRx * 0.27, m.muzzleRy * 0.3)}
          </g>
          <g className="pet-rig-mouth-talk pet-rig-mouth-b">
            {talkMouth(m.muzzleRx * 0.5, m.muzzleRy * 0.56)}
          </g>
          <g className="pet-rig-mouth-talk pet-rig-mouth-c">
            {talkMouth(m.muzzleRx * 0.34, m.muzzleRy * 0.44)}
          </g>
        </>
      ) : null}
    </g>
  );
}

function Pencil({ x, y, palette }: { x: number; y: number; palette: Palette }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(22)`}>
      <g className="pet-rig-pencil" style={origin(0, 0)}>
        <rect
          x={-3.6}
          y={-46}
          width={7.2}
          height={38}
          rx={2}
          fill={palette.accent}
          stroke={palette.line}
          strokeWidth={2.2}
        />
        <path
          d="M -3.6 -46 L 0 -57 L 3.6 -46 Z"
          fill={palette.page}
          stroke={palette.line}
          strokeWidth={2.1}
          strokeLinejoin="round"
        />
        <path d="M -1.5 -52.4 L 0 -57 L 1.5 -52.4 Z" fill={palette.line} />
        <rect
          x={-4}
          y={-11}
          width={8}
          height={5}
          fill="#cbd4dc"
          stroke={palette.line}
          strokeWidth={1.8}
        />
        <rect
          x={-4}
          y={-8}
          width={8}
          height={10}
          rx={3}
          fill="#f08a96"
          stroke={palette.line}
          strokeWidth={2}
        />
        <path
          d="M -3.6 -32 H 3.6 M -3.6 -26 H 3.6"
          stroke={palette.stripe}
          strokeWidth={1.5}
          opacity={0.7}
        />
      </g>
    </g>
  );
}

function Bow({ x, y, palette, scale }: { x: number; y: number; palette: Palette; scale: number }) {
  const rx = 12 * scale;
  const ry = 8.5 * scale;
  return (
    <g transform={`rotate(-8 ${x} ${y})`}>
      <path
        d={`M ${x} ${y + 2} l ${-7 * scale} ${15 * scale} l ${5 * scale} ${-2 * scale} l ${4 * scale} ${6 * scale} Z`}
        fill={palette.accessoryDeep}
        stroke={palette.line}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <path
        d={`M ${x} ${y + 2} l ${7 * scale} ${15 * scale} l ${-5 * scale} ${-2 * scale} l ${-4 * scale} ${6 * scale} Z`}
        fill={palette.accessoryDeep}
        stroke={palette.line}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <ellipse
        cx={x - rx * 0.92}
        cy={y}
        rx={rx}
        ry={ry}
        transform={`rotate(-22 ${x - rx * 0.92} ${y})`}
        fill={palette.accessory}
        stroke={palette.line}
        strokeWidth={3}
      />
      <ellipse
        cx={x + rx * 0.92}
        cy={y}
        rx={rx}
        ry={ry}
        transform={`rotate(22 ${x + rx * 0.92} ${y})`}
        fill={palette.accessory}
        stroke={palette.line}
        strokeWidth={3}
      />
      <ellipse
        cx={x - rx * 0.92}
        cy={y + 1}
        rx={rx * 0.5}
        ry={ry * 0.5}
        fill={palette.accessoryDeep}
        opacity={0.65}
      />
      <ellipse
        cx={x + rx * 0.92}
        cy={y + 1}
        rx={rx * 0.5}
        ry={ry * 0.5}
        fill={palette.accessoryDeep}
        opacity={0.65}
      />
      <circle cx={x} cy={y} r={5 * scale} fill={palette.accent} stroke={palette.line} strokeWidth={2.8} />
    </g>
  );
}

function Bandana({
  cx,
  neckY,
  half,
  drop,
  palette,
}: {
  cx: number;
  neckY: number;
  half: number;
  drop: number;
  palette: Palette;
}) {
  return (
    <g>
      <path
        d={`M ${cx - half} ${neckY - 4} Q ${cx} ${neckY + 8} ${cx + half} ${neckY - 4} L ${cx} ${neckY + drop} Z`}
        fill={palette.accessory}
        stroke={palette.line}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path
        d={`M ${cx - half * 0.72} ${neckY - 1} Q ${cx} ${neckY + 7} ${cx + half * 0.72} ${neckY - 1}`}
        fill="none"
        stroke={palette.accessoryDeep}
        strokeWidth={2.4}
        strokeLinecap="round"
        opacity={0.8}
      />
      <path
        d={`M ${cx} ${neckY + 9} L ${cx} ${neckY + drop - 5}`}
        stroke={palette.accessoryDeep}
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.55}
      />
      <circle cx={cx} cy={neckY + drop * 0.42} r={2.7} fill={palette.page} opacity={0.95} />
    </g>
  );
}

function Medal({
  cx,
  neckY,
  medalY,
  palette,
  lineW,
}: {
  cx: number;
  neckY: number;
  medalY: number;
  palette: Palette;
  lineW: number;
}) {
  return (
    <g className="pet-rig-medal" style={origin(cx, neckY + 6)}>
      <path
        d={`M ${cx - 10} ${neckY + 2} L ${cx - 4} ${medalY - 7}`}
        stroke={palette.accessoryDeep}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <path
        d={`M ${cx + 10} ${neckY + 2} L ${cx + 4} ${medalY - 7}`}
        stroke="#3f7cc4"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <circle
        cx={cx}
        cy={medalY}
        r={11.5}
        fill={palette.accent}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <circle
        cx={cx}
        cy={medalY}
        r={7.4}
        fill="none"
        stroke={palette.line}
        strokeWidth={1.5}
        opacity={0.35}
      />
      <path
        d={`M ${cx} ${medalY - 5.2} l 1.6 3.4 3.6 0.5 -2.6 2.5 0.6 3.6 -3.2 -1.7 -3.2 1.7 0.6 -3.6 -2.6 -2.5 3.6 -0.5 z`}
        fill={palette.page}
        opacity={0.92}
      />
    </g>
  );
}

function Backpack({
  body,
  palette,
  lineW,
}: {
  body: Metrics["body"];
  palette: Palette;
  lineW: number;
}) {
  const x = body.cx + body.rx * 0.5;
  const y = body.cy - body.ry * 0.26;
  const w = body.rx * 0.82;
  const h = body.ry * 0.9;
  return (
    <g>
      <path
        d={`M ${x + w * 0.25} ${y - 1} Q ${x + w * 0.45} ${y - 25} ${x + w * 0.72} ${y - 1}`}
        fill="none"
        stroke={palette.line}
        strokeWidth={7}
        strokeLinecap="round"
      />
      <path
        d={`M ${x + w * 0.25} ${y - 1} Q ${x + w * 0.45} ${y - 25} ${x + w * 0.72} ${y - 1}`}
        fill="none"
        stroke={palette.bagDeep}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={w * 0.34}
        fill={palette.bag}
        stroke={palette.line}
        strokeWidth={lineW}
      />
      <path
        d={`M ${x + 3} ${y + h * 0.34} Q ${x + w * 0.5} ${y + h * 0.44} ${x + w - 3} ${y + h * 0.34}`}
        fill="none"
        stroke={palette.bagDeep}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <rect
        x={x + w * 0.18}
        y={y + h * 0.44}
        width={w * 0.64}
        height={h * 0.34}
        rx={w * 0.16}
        fill={palette.bagDeep}
        stroke={palette.line}
        strokeWidth={lineW * 0.6}
      />
      <circle
        cx={x + w * 0.5}
        cy={y + h * 0.58}
        r={3.2}
        fill={palette.accent}
        stroke={palette.line}
        strokeWidth={1.6}
      />
    </g>
  );
}

function Satchel({
  body,
  palette,
  lineW,
}: {
  body: Metrics["body"];
  palette: Palette;
  lineW: number;
}) {
  const x = body.cx + body.rx * 0.68;
  const y = body.cy + body.ry * 0.12;
  const w = body.rx * 0.74;
  const h = body.ry * 0.46;
  return (
    <g>
      <path
        d={`M ${body.cx - body.rx * 0.72} ${body.cy - body.ry * 0.62} L ${x + w * 0.1} ${y + 5}`}
        fill="none"
        stroke={palette.line}
        strokeWidth={lineW + 9}
        strokeLinecap="round"
      />
      <path
        d={`M ${body.cx - body.rx * 0.72} ${body.cy - body.ry * 0.62} L ${x + w * 0.1} ${y + 5}`}
        fill="none"
        stroke={palette.strap}
        strokeWidth={7}
        strokeLinecap="round"
      />
      <g transform={`rotate(7 ${x + w * 0.5} ${y + h * 0.5})`}>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={11}
          fill={palette.bag}
          stroke={palette.line}
          strokeWidth={lineW}
        />
        <path
          d={`M ${x + 2} ${y + 5} H ${x + w - 2} V ${y + h * 0.48} Q ${x + w * 0.5} ${y + h * 0.64} ${x + 2} ${y + h * 0.48} Z`}
          fill={palette.bagDeep}
          stroke={palette.line}
          strokeWidth={lineW * 0.72}
          strokeLinejoin="round"
        />
        <circle
          cx={x + w * 0.5}
          cy={y + h * 0.52}
          r={4}
          fill={palette.accent}
          stroke={palette.line}
          strokeWidth={1.8}
        />
      </g>
    </g>
  );
}

function FloorBook({ palette, lineW }: { palette: Palette; lineW: number }) {
  return (
    <g className="pet-rig-prop" transform="translate(22 268) rotate(-3)">
      <rect
        x={0}
        y={6}
        width={46}
        height={12}
        rx={4}
        fill={palette.bookDeep}
        stroke={palette.line}
        strokeWidth={lineW * 0.72}
      />
      <rect x={5} y={8} width={37} height={8} rx={2} fill={palette.page} opacity={0.92} />
      <g transform="rotate(4 24 6)">
        <rect
          x={3}
          y={-7}
          width={42}
          height={12}
          rx={4}
          fill={palette.book}
          stroke={palette.line}
          strokeWidth={lineW * 0.72}
        />
        <rect x={8} y={-4.5} width={31} height={6.5} rx={2} fill={palette.page} opacity={0.95} />
        <rect x={31} y={-7} width={4.5} height={14} rx={1.5} fill={palette.accent} />
      </g>
    </g>
  );
}

function FloorTrophy({ palette, lineW }: { palette: Palette; lineW: number }) {
  return (
    <g className="pet-rig-prop" transform="translate(44 285)">
      <path
        d="M -14 -38 Q -27 -37 -22 -27 Q -18 -21 -11 -24"
        fill="none"
        stroke={palette.line}
        strokeWidth={lineW * 0.62 + 4}
        strokeLinecap="round"
      />
      <path
        d="M 14 -38 Q 27 -37 22 -27 Q 18 -21 11 -24"
        fill="none"
        stroke={palette.line}
        strokeWidth={lineW * 0.62 + 4}
        strokeLinecap="round"
      />
      <path
        d="M -14 -38 Q -27 -37 -22 -27 Q -18 -21 -11 -24"
        fill="none"
        stroke={palette.accent}
        strokeWidth={lineW * 0.62}
        strokeLinecap="round"
      />
      <path
        d="M 14 -38 Q 27 -37 22 -27 Q 18 -21 11 -24"
        fill="none"
        stroke={palette.accent}
        strokeWidth={lineW * 0.62}
        strokeLinecap="round"
      />
      <path
        d="M -15 -43 Q -17 -22 0 -18 Q 17 -22 15 -43 Z"
        fill={palette.accent}
        stroke={palette.line}
        strokeWidth={lineW * 0.72}
        strokeLinejoin="round"
      />
      <path
        d="M -8 -38 Q -7 -27 0 -24"
        fill="none"
        stroke={palette.page}
        strokeWidth={2.4}
        strokeLinecap="round"
        opacity={0.65}
      />
      <rect
        x={-3.5}
        y={-19}
        width={7}
        height={10}
        fill={palette.deep}
        stroke={palette.line}
        strokeWidth={lineW * 0.66}
      />
      <rect
        x={-16}
        y={-10}
        width={32}
        height={7}
        rx={2.5}
        fill={palette.deep}
        stroke={palette.line}
        strokeWidth={lineW * 0.72}
      />
      <rect
        x={-10}
        y={-17}
        width={20}
        height={5}
        rx={2}
        fill={palette.accent}
        stroke={palette.line}
        strokeWidth={lineW * 0.62}
      />
    </g>
  );
}

function JoySparks({ m, palette }: { m: Metrics; palette: Palette }) {
  const { head } = m;
  const sparks = [
    { x: head.cx - head.rx * 1.28, y: head.cy - head.ry * 0.58, s: 1, delay: "0s" },
    { x: head.cx + head.rx * 1.26, y: head.cy - head.ry * 0.94, s: 1.15, delay: "0.32s" },
    { x: head.cx + head.rx * 0.9, y: head.cy - head.ry * 1.42, s: 0.82, delay: "0.68s" },
  ];
  return (
    <g aria-hidden="true" className="pet-rig-joy">
      {sparks.map((spark, index) => (
        <g
          key={index}
          transform={`translate(${spark.x} ${spark.y}) scale(${spark.s})`}
        >
          <path
            className="pet-rig-spark"
            d="M 0 -9 Q 1.8 -1.8 9 0 Q 1.8 1.8 0 9 Q -1.8 1.8 -9 0 Q -1.8 -1.8 0 -9 Z"
            fill={index === 1 ? palette.accessory : palette.accent}
            stroke={palette.line}
            strokeWidth={1.6}
            style={{ ...origin(0, 0), animationDelay: spark.delay }}
          />
        </g>
      ))}
    </g>
  );
}

export type PetRigProps = {
  species: PetSpecies;
  stage: PetStage;
  mood?: PetRigMood;
  speaking?: boolean;
  className?: string;
  label?: string;
  title?: string;
  decorative?: boolean;
};

export function PetRig({
  species,
  stage,
  mood = "idle",
  speaking = false,
  className = "",
  label,
  title,
  decorative = false,
}: PetRigProps) {
  const stageKey = effectiveStage(stage);
  const m = METRICS[stageKey];
  const palette = PALETTES[species];
  const meta = PET_SPECIES_META[species];
  const stageLabel = PET_STAGE_META[stage].label;
  const aria = label ?? meta.label;
  const heading = title ?? `${meta.label} — ${stageLabel}`;
  const { head, body } = m;
  const lineW =
    stageKey === "BABY" ? 4.2 : stageKey === "SMALL" ? 4 : stageKey === "TEEN" ? 3.8 : 3.6;
  const fur = `url(#pr-${species}-fur)`;
  const belly = `url(#pr-${species}-belly)`;
  const iris = `url(#pr-${species}-iris)`;

  const eyeY = head.cy + m.eyeDy;
  const muzzleY = head.cy + m.muzzleDy;
  const noseY = muzzleY - m.muzzleRy * 0.26;
  const mouthY = muzzleY + m.muzzleRy * 0.35;
  const neckY = body.cy - body.ry + 5;
  const footBottom = m.footY + m.footRy;
  const shadowY = footBottom - 1;
  const stageIndex = STAGE_ORDER.indexOf(stageKey);
  const blinkDelay = Number(
    (0.45 + stageIndex * 0.37 + (species === "CAT" ? 0 : 0.61)).toFixed(2),
  );
  const blinkDuration = Number(
    (4.2 + stageIndex * 0.36 + (species === "CAT" ? 0 : 0.22)).toFixed(2),
  );
  const blinkStyle: CSSProperties = {
    animationDelay: `${blinkDelay}s`,
    animationDuration: `${blinkDuration}s`,
  };

  const isCat = species === "CAT";
  const isDog = species === "DOG";
  const raised = mood === "happy" || mood === "celebrate";
  const sleeping = mood === "sleeping";

  const tailWidth = (
    isCat
      ? stageKey === "BABY"
        ? 8.5
        : stageKey === "SMALL"
          ? 10
          : stageKey === "TEEN"
            ? 11.5
            : 13
      : stageKey === "BABY"
        ? 10.5
        : stageKey === "SMALL"
          ? 13
          : stageKey === "TEEN"
            ? 15.5
            : 17.5
  ) * m.tail;
  const tailBaseX = isCat
    ? body.cx - body.rx * 0.58
    : body.cx + body.rx * 0.58;
  const tailBaseY = isCat
    ? body.cy + body.ry * 0.38
    : body.cy + body.ry * 0.25;
  const tailTipX = isCat
    ? body.cx - body.rx - 27 * m.tail
    : body.cx + body.rx + 31 * m.tail;
  const tailTipY = isCat
    ? body.cy - 48 * m.tail
    : body.cy - 38 * m.tail;
  const tailD = isCat
    ? `M ${tailBaseX} ${tailBaseY} C ${body.cx - body.rx - 20 * m.tail} ${body.cy + body.ry * 0.55}, ${body.cx - body.rx - 42 * m.tail} ${body.cy - 2 * m.tail}, ${tailTipX} ${tailTipY}`
    : `M ${tailBaseX} ${tailBaseY} C ${body.cx + body.rx + 20 * m.tail} ${body.cy + body.ry * 0.15}, ${body.cx + body.rx + 42 * m.tail} ${body.cy - 6 * m.tail}, ${tailTipX} ${tailTipY}`;

  const legTop = body.cy + body.ry * 0.3;
  const armLift = raised
    ? mood === "celebrate"
      ? 0.96
      : 0.68
    : sleeping
      ? 0.44
      : mood === "warm"
        ? 0.34
        : 0.32;
  const armOut = raised
    ? mood === "celebrate"
      ? 1.18
      : 1.14
    : sleeping
      ? 0.98
      : 1.04;

  const bandanaHalf = head.rx * 0.58;
  const bandanaDrop = body.ry * 0.52;
  const medalY = body.cy - body.ry * 0.12;

  const earPath = (side: -1 | 1) => {
    const earH = head.ry * 0.84 * m.ear;
    const innerBaseX = head.cx + side * head.rx * 0.2;
    const innerBaseY = head.cy - head.ry * 0.72;
    const tipX = head.cx + side * head.rx * 0.74;
    const tipY = head.cy - head.ry - earH;
    const outerBaseX = head.cx + side * head.rx * 1.02;
    const outerBaseY = head.cy - head.ry * 0.12;
    return `M ${innerBaseX} ${innerBaseY} L ${tipX} ${tipY} L ${outerBaseX} ${outerBaseY} Z`;
  };
  const innerEarPath = (side: -1 | 1) => {
    const earH = head.ry * 0.84 * m.ear;
    const innerBaseX = head.cx + side * head.rx * 0.34;
    const innerBaseY = head.cy - head.ry * 0.63;
    const tipX = head.cx + side * head.rx * 0.66;
    const tipY = head.cy - head.ry - earH * 0.48;
    const outerBaseX = head.cx + side * head.rx * 0.82;
    const outerBaseY = head.cy - head.ry * 0.25;
    return `M ${innerBaseX} ${innerBaseY} L ${tipX} ${tipY} L ${outerBaseX} ${outerBaseY} Z`;
  };

  const pencilX = head.cx + head.rx * (isCat ? 0.62 : 0.56);
  const pencilY = head.cy - head.ry * (isCat ? 0.72 : 0.56);
  const earCxOffset = head.rx * 0.9;
  const floppyEarRx = head.rx * 0.28 * m.ear;
  const floppyEarRy = head.ry * 0.74 * m.ear;
  const floppyEarY = head.cy + head.ry * 0.08;

  const rootClass = [
    "pet-rig",
    `pet-rig-${species.toLowerCase()}`,
    `pet-rig-${stageKey.toLowerCase()}`,
    `pet-rig-mood-${mood}`,
    speaking ? "pet-rig-talking" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 300"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : aria}
      aria-hidden={decorative ? true : undefined}
      data-pet-character={species}
      data-pet-stage={stageKey}
      data-pet-rig
      data-pet-mood={mood}
      className={rootClass}
    >
      {decorative ? null : <title>{heading}</title>}
      <RigDefs species={species} palette={palette} />

      <ellipse
        className="pet-rig-shadow"
        cx={body.cx}
        cy={shadowY}
        rx={body.rx * 1.32}
        ry={Math.max(7.5, body.rx * 0.2)}
        fill="url(#pr-shadow)"
        style={origin(body.cx, shadowY)}
      />

      {stageKey === "ADULT" ? (
        isCat ? (
          <FloorBook palette={palette} lineW={lineW} />
        ) : (
          <FloorTrophy palette={palette} lineW={lineW} />
        )
      ) : null}

      <g className="pet-rig-actor" style={origin(body.cx, footBottom)}>
        <g className="pet-rig-tail" style={origin(tailBaseX, tailBaseY)}>
          <path
            d={tailD}
            fill="none"
            stroke={palette.line}
            strokeWidth={tailWidth + lineW * 1.45}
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
            strokeWidth={lineW * 0.72}
          />
        </g>

        {([-1, 1] as const).map((side) => {
          const x = body.cx + side * m.legDx;
          return (
            <g
              key={`leg-${side}`}
              className={`pet-rig-leg ${side === -1 ? "pet-rig-leg-left" : "pet-rig-leg-right"}`}
              style={origin(x, legTop)}
            >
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

        <g className="pet-rig-upper" style={origin(body.cx, body.cy + body.ry)}>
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
            cy={body.cy + body.ry * 0.16}
            rx={body.rx * 0.57}
            ry={body.ry * 0.63}
            fill={belly}
            opacity={0.94}
          />
          {isCat ? (
            <g
              fill="none"
              stroke={palette.stripe}
              strokeWidth={lineW * 0.82}
              strokeLinecap="round"
              opacity={0.78}
            >
              <path
                d={`M ${body.cx - body.rx * 0.9} ${body.cy - body.ry * 0.12} q ${body.rx * 0.14} ${body.ry * 0.02} ${body.rx * 0.18} ${body.ry * 0.15}`}
              />
              <path
                d={`M ${body.cx - body.rx * 0.96} ${body.cy + body.ry * 0.12} q ${body.rx * 0.12} 0 ${body.rx * 0.18} ${body.ry * 0.11}`}
              />
              <path
                d={`M ${body.cx + body.rx * 0.9} ${body.cy - body.ry * 0.12} q -${body.rx * 0.14} ${body.ry * 0.02} -${body.rx * 0.18} ${body.ry * 0.15}`}
              />
              <path
                d={`M ${body.cx + body.rx * 0.96} ${body.cy + body.ry * 0.12} q -${body.rx * 0.12} 0 -${body.rx * 0.18} ${body.ry * 0.11}`}
              />
            </g>
          ) : null}

          <ellipse
            cx={body.cx}
            cy={neckY - 1}
            rx={body.rx * 0.45}
            ry={9}
            fill={fur}
            stroke={palette.line}
            strokeWidth={lineW}
          />

          {isDog && (stageKey === "TEEN" || stageKey === "ADULT") ? (
            <>
              <Backpack body={body} palette={palette} lineW={lineW} />
              <path
                d={`M ${body.cx - body.rx * 0.52} ${body.cy - body.ry * 0.52} Q ${body.cx - body.rx * 0.24} ${body.cy - body.ry * 0.2} ${body.cx - body.rx * 0.16} ${body.cy + body.ry * 0.28}`}
                fill="none"
                stroke={palette.line}
                strokeWidth={lineW + 7}
                strokeLinecap="round"
              />
              <path
                d={`M ${body.cx - body.rx * 0.52} ${body.cy - body.ry * 0.52} Q ${body.cx - body.rx * 0.24} ${body.cy - body.ry * 0.2} ${body.cx - body.rx * 0.16} ${body.cy + body.ry * 0.28}`}
                fill="none"
                stroke={palette.strap}
                strokeWidth={6}
                strokeLinecap="round"
              />
            </>
          ) : null}

          {isCat && (stageKey === "TEEN" || stageKey === "ADULT") ? (
            <Satchel body={body} palette={palette} lineW={lineW} />
          ) : null}

          {stageKey === "ADULT" ? (
            <Medal
              cx={body.cx}
              neckY={neckY}
              medalY={medalY}
              palette={palette}
              lineW={lineW}
            />
          ) : null}

          {([-1, 1] as const).map((side) => {
            const shoulderX = body.cx + side * body.rx * 0.74;
            const shoulderY = body.cy - body.ry * 0.1;
            const handX = body.cx + side * body.rx * armOut;
            const handY = body.cy - body.ry * armLift;
            const controlX = body.cx + side * body.rx * (armOut + (raised ? 0.2 : 0.16));
            const controlY =
              (shoulderY + handY) / 2 + (raised ? -body.ry * 0.14 : body.ry * 0.08);
            const d = `M ${shoulderX} ${shoulderY} Q ${controlX} ${controlY} ${handX} ${handY}`;
            const handR = Math.max(6.2, m.arm * 0.82);
            return (
              <g
                key={`arm-${side}`}
                className={`pet-rig-arm ${side === -1 ? "pet-rig-arm-left" : "pet-rig-arm-right"}`}
                style={origin(shoulderX, shoulderY)}
              >
                <path
                  d={d}
                  fill="none"
                  stroke={palette.line}
                  strokeWidth={m.arm + lineW}
                  strokeLinecap="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={fur}
                  strokeWidth={m.arm}
                  strokeLinecap="round"
                />
                <circle
                  cx={handX}
                  cy={handY}
                  r={handR}
                  fill={belly}
                  stroke={palette.line}
                  strokeWidth={lineW * 0.8}
                />
              </g>
            );
          })}

          {isDog ? (
            <Bandana
              cx={body.cx}
              neckY={neckY}
              half={bandanaHalf}
              drop={bandanaDrop}
              palette={palette}
            />
          ) : stageKey === "BABY" || stageKey === "SMALL" ? (
            <Bow
              x={body.cx + head.rx * 0.55}
              y={neckY + 1}
              palette={palette}
              scale={stageKey === "BABY" ? 1 : 0.92}
            />
          ) : null}

          <g className="pet-rig-head" style={origin(head.cx, neckY + 4)}>
            {stageKey !== "BABY" ? (
              <Pencil x={pencilX} y={pencilY} palette={palette} />
            ) : null}

            {isCat
              ? ([-1, 1] as const).map((side) => (
                  <g
                    key={`ear-${side}`}
                    className={`pet-rig-ear ${side === -1 ? "pet-rig-ear-left" : "pet-rig-ear-right"}`}
                    style={origin(
                      head.cx + side * head.rx * 0.62,
                      head.cy - head.ry * 0.28,
                    )}
                  >
                    <path
                      d={earPath(side)}
                      fill={fur}
                      stroke={palette.line}
                      strokeWidth={lineW}
                      strokeLinejoin="round"
                    />
                    <path d={innerEarPath(side)} fill={palette.inner} opacity={0.75} />
                    {stageKey === "ADULT" ? (
                      <path
                        d={`M ${head.cx + side * head.rx * 0.74} ${head.cy - head.ry - head.ry * 0.84 * m.ear - 1} l ${side * 4} -7 M ${head.cx + side * head.rx * 0.68} ${head.cy - head.ry - head.ry * 0.84 * m.ear + 3} l ${side * 1} -8`}
                        fill="none"
                        stroke={palette.line}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    ) : null}
                  </g>
                ))
              : ([-1, 1] as const).map((side) => (
                  <g
                    key={`ear-${side}`}
                    transform={`rotate(${side === -1 ? 13 : -13} ${head.cx + side * earCxOffset} ${floppyEarY})`}
                  >
                    <g
                      className={`pet-rig-ear ${side === -1 ? "pet-rig-ear-left" : "pet-rig-ear-right"}`}
                      style={origin(
                        head.cx + side * earCxOffset,
                        floppyEarY - floppyEarRy * 0.8,
                      )}
                    >
                      <ellipse
                        cx={head.cx + side * earCxOffset}
                        cy={floppyEarY}
                        rx={floppyEarRx}
                        ry={floppyEarRy}
                        fill={palette.deep}
                        stroke={palette.line}
                        strokeWidth={lineW}
                      />
                      <ellipse
                        cx={head.cx + side * earCxOffset}
                        cy={floppyEarY + floppyEarRy * 0.12}
                        rx={floppyEarRx * 0.5}
                        ry={floppyEarRy * 0.62}
                        fill={palette.inner}
                        opacity={0.55}
                      />
                    </g>
                  </g>
                ))}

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
              opacity={0.32}
            />

            {isCat ? (
              <>
                <g
                  fill="none"
                  stroke={palette.stripe}
                  strokeWidth={lineW * 0.88}
                  strokeLinecap="round"
                  opacity={0.92}
                >
                  <path
                    d={`M ${head.cx} ${head.cy - head.ry * 0.87} Q ${head.cx - 1.5} ${head.cy - head.ry * 0.68} ${head.cx - 5} ${head.cy - head.ry * 0.52}`}
                  />
                  <path
                    d={`M ${head.cx - head.rx * 0.24} ${head.cy - head.ry * 0.82} Q ${head.cx - head.rx * 0.17} ${head.cy - head.ry * 0.68} ${head.cx - head.rx * 0.15} ${head.cy - head.ry * 0.55}`}
                  />
                  <path
                    d={`M ${head.cx + head.rx * 0.24} ${head.cy - head.ry * 0.82} Q ${head.cx + head.rx * 0.17} ${head.cy - head.ry * 0.68} ${head.cx + head.rx * 0.15} ${head.cy - head.ry * 0.55}`}
                  />
                  <path
                    d={`M ${head.cx - head.rx * 0.95} ${head.cy - head.ry * 0.08} Q ${head.cx - head.rx * 0.82} ${head.cy - head.ry * 0.05} ${head.cx - head.rx * 0.72} ${head.cy + head.ry * 0.02}`}
                  />
                  <path
                    d={`M ${head.cx - head.rx * 0.94} ${head.cy + head.ry * 0.12} Q ${head.cx - head.rx * 0.82} ${head.cy + head.ry * 0.14} ${head.cx - head.rx * 0.73} ${head.cy + head.ry * 0.21}`}
                  />
                  <path
                    d={`M ${head.cx + head.rx * 0.95} ${head.cy - head.ry * 0.08} Q ${head.cx + head.rx * 0.82} ${head.cy - head.ry * 0.05} ${head.cx + head.rx * 0.72} ${head.cy + head.ry * 0.02}`}
                  />
                  <path
                    d={`M ${head.cx + head.rx * 0.94} ${head.cy + head.ry * 0.12} Q ${head.cx + head.rx * 0.82} ${head.cy + head.ry * 0.14} ${head.cx + head.rx * 0.73} ${head.cy + head.ry * 0.21}`}
                  />
                </g>
                <ellipse
                  cx={head.cx}
                  cy={head.cy - head.ry * 0.34}
                  rx={head.rx * 0.2}
                  ry={head.ry * 0.25}
                  fill={belly}
                  opacity={0.28}
                />
              </>
            ) : (
              <>
                <path
                  d={`M ${head.cx - head.rx * 0.95} ${head.cy + head.ry * 0.08} L ${head.cx - head.rx * 1.12} ${head.cy + head.ry * 0.22} L ${head.cx - head.rx * 0.86} ${head.cy + head.ry * 0.34} Z`}
                  fill={fur}
                  stroke={palette.line}
                  strokeWidth={lineW * 0.8}
                  strokeLinejoin="round"
                />
                <path
                  d={`M ${head.cx + head.rx * 0.95} ${head.cy + head.ry * 0.08} L ${head.cx + head.rx * 1.12} ${head.cy + head.ry * 0.22} L ${head.cx + head.rx * 0.86} ${head.cy + head.ry * 0.34} Z`}
                  fill={fur}
                  stroke={palette.line}
                  strokeWidth={lineW * 0.8}
                  strokeLinejoin="round"
                />
                <ellipse
                  cx={head.cx}
                  cy={head.cy - head.ry * 0.36}
                  rx={head.rx * 0.22}
                  ry={head.ry * 0.33}
                  fill={belly}
                  opacity={0.5}
                />
                <ellipse
                  cx={head.cx - m.eyeDx}
                  cy={eyeY - m.eyeRy * 1.42}
                  rx={4.4}
                  ry={2.5}
                  fill={palette.stripe}
                  opacity={0.65}
                />
                <ellipse
                  cx={head.cx + m.eyeDx}
                  cy={eyeY - m.eyeRy * 1.42}
                  rx={4.4}
                  ry={2.5}
                  fill={palette.stripe}
                  opacity={0.65}
                />
              </>
            )}

            <g opacity={0.5}>
              <ellipse
                cx={head.cx - m.blushDx}
                cy={head.cy + m.blushDy}
                rx={Math.max(6, head.rx * 0.15)}
                ry={Math.max(3.5, head.rx * 0.085)}
                fill="#ff7f9e"
              />
              <ellipse
                cx={head.cx + m.blushDx}
                cy={head.cy + m.blushDy}
                rx={Math.max(6, head.rx * 0.15)}
                ry={Math.max(3.5, head.rx * 0.085)}
                fill="#ff7f9e"
              />
            </g>

            <Eyes
              species={species}
              mood={mood}
              cx={head.cx}
              eyeY={eyeY}
              m={m}
              palette={palette}
              fur={fur}
              iris={iris}
              lineW={lineW}
              blinkStyle={blinkStyle}
            />

            {isCat ? (
              <>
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
              </>
            ) : (
              <>
                <ellipse
                  cx={head.cx}
                  cy={muzzleY}
                  rx={m.muzzleRx}
                  ry={m.muzzleRy}
                  fill={belly}
                  stroke={palette.line}
                  strokeWidth={lineW * 0.55}
                  strokeOpacity={0.4}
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
              </>
            )}

            <path
              d={`M ${head.cx} ${noseY + (isCat ? m.muzzleRy * 0.36 : m.muzzleRy * 0.22)} L ${head.cx} ${mouthY - 1}`}
              stroke={palette.line}
              strokeWidth={lineW * 0.62}
              strokeLinecap="round"
            />

            <Mouth
              cx={head.cx}
              mouthY={mouthY}
              m={m}
              palette={palette}
              mood={mood}
              lineW={lineW}
              speaking={speaking}
            />

            {isCat ? (
              <g
                fill="none"
                stroke={palette.line}
                strokeWidth={Math.max(1.4, lineW * 0.42)}
                strokeLinecap="round"
                opacity={0.62}
              >
                {([-1, 1] as const).map((side) => {
                  const startX = head.cx + side * m.muzzleRx * 0.72;
                  const endX = head.cx + side * (head.rx + 14);
                  return (
                    <g key={`whisker-${side}`}>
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
            ) : (
              <path
                d={`M ${head.cx - m.muzzleRx * 0.45} ${muzzleY + m.muzzleRy * 0.78} Q ${head.cx} ${muzzleY + m.muzzleRy * 1.04} ${head.cx + m.muzzleRx * 0.45} ${muzzleY + m.muzzleRy * 0.78}`}
                fill="none"
                stroke={palette.line}
                strokeWidth={lineW * 0.5}
                strokeLinecap="round"
                opacity={0.45}
              />
            )}

            {sleeping ? (
              <g className="pet-rig-zzz" fill={palette.eyeBase}>
                <text
                  x={head.cx + head.rx * 0.82}
                  y={head.cy - head.ry * 0.55}
                  fontSize={stageKey === "BABY" ? 27 : 23}
                  fontWeight={800}
                >
                  z
                </text>
                <text
                  x={head.cx + head.rx * 1.12}
                  y={head.cy - head.ry * 0.95}
                  fontSize={stageKey === "BABY" ? 21 : 18}
                  fontWeight={800}
                  opacity={0.82}
                >
                  z
                </text>
              </g>
            ) : null}
          </g>
        </g>
      </g>

      {mood === "happy" || mood === "celebrate" ? (
        <JoySparks m={m} palette={palette} />
      ) : null}
    </svg>
  );
}
