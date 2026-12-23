import { BrandMark } from "@/components/brand-mark";
import { OgRtlText } from "@/components/og-rtl-text";
import { formatFaNumber } from "@/domain/format";
import type { PetSpecies, PetStage } from "@/domain/pet";
import { petCharacterImageDataUri } from "@/server/og/pet-art";

export type WeeklyRecapCardFormat = "story" | "square" | "og";

export const WEEKLY_RECAP_CARD_SIZES: Record<
  WeeklyRecapCardFormat,
  { width: number; height: number }
> = {
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  og: { width: 1200, height: 630 },
};

function StatBox({
  label,
  value,
  labelSize,
  valueSize,
  padding,
}: {
  label: string;
  value: string;
  labelSize: number;
  valueSize: number;
  padding: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255,255,255,0.07)",
        border: "1px solid rgba(255,255,255,0.14)",
        borderRadius: 22,
        padding: `${padding}px 10px`,
      }}
    >
      <OgRtlText
        text={label}
        style={{ fontSize: labelSize, color: "#a5b4fc" }}
      />
      <OgRtlText
        text={value}
        style={{
          marginTop: 6,
          fontSize: valueSize,
          fontWeight: 700,
          lineHeight: 1.3,
        }}
      />
    </div>
  );
}

export function WeeklyRecapCardImage({
  format,
  name,
  activeDays,
  answers,
  lessons,
  accuracy,
  xpEarned,
  streak,
  level,
  focusLesson,
  petLabel,
  petSpecies = null,
  petStage = null,
}: {
  format: WeeklyRecapCardFormat;
  name: string | null;
  activeDays: number;
  answers: number;
  lessons: number;
  accuracy: number;
  xpEarned: number;
  streak: number;
  level: number;
  focusLesson: string | null;
  petLabel: string | null;
  petSpecies?: PetSpecies | null;
  petStage?: PetStage | null;
}) {
  const og = format === "og";
  const square = format === "square";
  const petArtHeight = og ? 30 : square ? 40 : 48;
  const petArtWidth = Math.round((petArtHeight * 240) / 280);
  const petArt =
    petSpecies && petStage
      ? petCharacterImageDataUri({
          species: petSpecies,
          stage: petStage,
          pose: "happy",
          width: petArtWidth,
          height: petArtHeight,
        })
      : null;

  const pad = og ? 44 : square ? 60 : 76;
  const logo = og ? 58 : square ? 78 : 88;
  const appSize = og ? 28 : square ? 38 : 42;
  const tagSize = og ? 13 : square ? 18 : 21;
  const badgeSize = og ? 14 : square ? 19 : 22;
  const eyebrow = og ? 17 : square ? 23 : 27;
  const titleSize = og ? 46 : square ? 66 : 76;
  const nameSize = og ? 20 : square ? 26 : 30;
  const bigNumber = og ? 96 : square ? 140 : 168;
  const bigSub = og ? 22 : square ? 30 : 35;
  const statLabel = og ? 13 : square ? 17 : 21;
  const statValue = og ? 24 : square ? 32 : 38;
  const bodySize = og ? 17 : square ? 22 : 26;
  const ctaSize = og ? 21 : square ? 28 : 33;
  const ctaSub = og ? 13 : square ? 17 : 20;
  const rowGap = og ? 10 : square ? 16 : 20;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        direction: "rtl",
        position: "relative",
        overflow: "hidden",
        padding: pad,
        color: "#f8fafc",
        fontFamily: "Vazirmatn",
        backgroundColor: "#07101f",
        backgroundImage:
          "linear-gradient(155deg, #07101f 0%, #12264a 52%, #0b1b33 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -180,
          left: -140,
          width: 560,
          height: 560,
          borderRadius: 9999,
          background:
            "radial-gradient(circle, rgba(245,158,11,0.32) 0%, rgba(245,158,11,0) 68%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -220,
          right: -160,
          width: 600,
          height: 600,
          borderRadius: 9999,
          background:
            "radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(16,185,129,0) 68%)",
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: logo,
              height: logo,
              marginLeft: og ? 12 : 16,
              borderRadius: 22,
              background: "linear-gradient(135deg, #8b9cff 0%, #4338ca 58%, #3730a3 100%)",
              color: "#f8fafc",
            }}
          >
            <BrandMark
              width={Math.round(logo * 0.52)}
              height={Math.round(logo * 0.52)}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <OgRtlText
              text="نارم"
              style={{ fontSize: appSize, fontWeight: 700, lineHeight: 1.2 }}
            />
            {og ? null : (
              <OgRtlText
                text="یادگیری بازی‌وار طراحی سیستم"
                style={{ marginTop: 4, fontSize: tagSize, color: "#fcd34d" }}
              />
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: `${og ? 7 : 10}px ${og ? 15 : 20}px`,
            borderRadius: 9999,
            background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.2)",
            color: "#fde68a",
          }}
        >
          <OgRtlText
            text="کارت هفته"
            style={{ fontSize: badgeSize, fontWeight: 700 }}
          />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          justifyContent: "center",
          width: "100%",
          position: "relative",
          marginTop: og ? 14 : 26,
        }}
      >
        <OgRtlText
          text="این هفته"
          style={{ fontSize: eyebrow, color: "#fcd34d", fontWeight: 700 }}
        />
        <OgRtlText
          text="هفتهٔ من در نارم"
          style={{
            marginTop: og ? 4 : 8,
            fontSize: titleSize,
            fontWeight: 700,
            lineHeight: 1.35,
          }}
        />
        {name ? (
          <OgRtlText
            text={name}
            style={{
              marginTop: og ? 2 : 6,
              fontSize: nameSize,
              color: "#cbd5e1",
            }}
          />
        ) : null}

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            alignItems: "flex-end",
            marginTop: og ? 10 : 18,
          }}
        >
          <span
            style={{
              fontSize: bigNumber,
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            {formatFaNumber(activeDays)}
          </span>
          <OgRtlText
            text="روز فعال از ۷ روز"
            style={{
              marginBottom: bigSub * 0.4,
              marginRight: 12,
              fontSize: bigSub,
              fontWeight: 700,
              color: "#fcd34d",
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            width: "100%",
            marginTop: og ? 14 : 24,
            gap: rowGap,
          }}
        >
          <StatBox
            label="پاسخ"
            value={formatFaNumber(answers)}
            labelSize={statLabel}
            valueSize={statValue}
            padding={og ? 8 : 14}
          />
          <StatBox
            label="کوییز"
            value={formatFaNumber(lessons)}
            labelSize={statLabel}
            valueSize={statValue}
            padding={og ? 8 : 14}
          />
          <StatBox
            label="دقت"
            value={`${formatFaNumber(accuracy)}٪`}
            labelSize={statLabel}
            valueSize={statValue}
            padding={og ? 8 : 14}
          />
          <StatBox
            label="XP"
            value={formatFaNumber(xpEarned)}
            labelSize={statLabel}
            valueSize={statValue}
            padding={og ? 8 : 14}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            flexWrap: "wrap",
            gap: og ? 6 : 10,
            marginTop: og ? 10 : 18,
          }}
        >
          <div
            style={{
              display: "flex",
              padding: `${og ? 5 : 7}px ${og ? 12 : 16}px`,
              borderRadius: 9999,
              background: "rgba(16,185,129,0.16)",
              border: "1px solid rgba(16,185,129,0.35)",
              color: "#a7f3d0",
            }}
          >
            <OgRtlText
              text={`استریک ${formatFaNumber(streak)} روز`}
              style={{ fontSize: bodySize, fontWeight: 700 }}
            />
          </div>
          <div
            style={{
              display: "flex",
              padding: `${og ? 5 : 7}px ${og ? 12 : 16}px`,
              borderRadius: 9999,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#e2e8f0",
            }}
          >
            <OgRtlText
              text={`سطح ${formatFaNumber(level)}`}
              style={{ fontSize: bodySize }}
            />
          </div>
          {petLabel || petArt ? (
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: og ? 4 : 6,
                padding: `${og ? 5 : 7}px ${og ? 12 : 16}px`,
                borderRadius: 9999,
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.16)",
                color: "#e2e8f0",
              }}
            >
              {petArt ? (
                <>
                  {/* Satori supports intrinsic img data URIs; next/image is not available there. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={petArt}
                    width={petArtWidth}
                    height={petArtHeight}
                    alt=""
                  />
                </>
              ) : null}
              {petLabel ? (
                <OgRtlText text={petLabel} style={{ fontSize: bodySize }} />
              ) : null}
            </div>
          ) : null}
        </div>

        {focusLesson ? (
          <OgRtlText
            text={`تمرکز بعدی: ${focusLesson}`}
            style={{
              marginTop: og ? 8 : 14,
              fontSize: bodySize,
              color: "#cbd5e1",
            }}
          />
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          position: "relative",
          padding: `${og ? 14 : 20}px ${og ? 18 : 24}px`,
          borderRadius: 24,
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.18)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <OgRtlText
            text="هفتهٔ بعد را هم بساز"
            style={{ fontSize: ctaSize, fontWeight: 700 }}
          />
          <OgRtlText
            text="نارم؛ رایگان شروع کن"
            style={{ marginTop: 4, fontSize: ctaSub, color: "#fcd34d" }}
          />
        </div>
        <div
          style={{
            display: "flex",
            padding: `${og ? 8 : 11}px ${og ? 16 : 20}px`,
            borderRadius: 9999,
            background: "rgba(245,158,11,0.2)",
            border: "1px solid rgba(245,158,11,0.42)",
            color: "#fde68a",
          }}
        >
          <OgRtlText
            text="نارم"
            style={{ fontSize: og ? 16 : 20, fontWeight: 700 }}
          />
        </div>
      </div>
    </div>
  );
}
