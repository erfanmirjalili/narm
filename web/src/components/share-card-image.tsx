import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { OgRtlText } from "@/components/og-rtl-text";
import type { PetSpecies, PetStage } from "@/domain/pet";
import { petCharacterImageDataUri } from "@/server/og/pet-art";

export type ShareCardFormat = "story" | "square" | "og";

export const SHARE_CARD_SIZES: Record<
  ShareCardFormat,
  { width: number; height: number }
> = {
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  og: { width: 1200, height: 630 },
};

function Stat({
  label,
  value,
  padding,
  labelSize,
  valueSize,
  children,
}: {
  label: string;
  value: string;
  padding: number;
  labelSize: number;
  valueSize: number;
  children?: ReactNode;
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
        padding: `${padding}px 12px`,
      }}
    >
      <OgRtlText
        text={label}
        style={{ fontSize: labelSize, color: "#a5b4fc" }}
      />
      {children ?? (
        <OgRtlText
          text={value}
          style={{
            marginTop: 6,
            fontSize: valueSize,
            fontWeight: 700,
            lineHeight: 1.35,
            textAlign: "center",
          }}
        />
      )}
    </div>
  );
}

export function ShareCardImage({
  format,
  courseTitle,
  lessonTitle,
  studentName,
  score,
  maxScore,
  streak,
  level,
  petLabel,
  petSpecies = null,
  petStage = null,
  percent,
  cta,
}: {
  format: ShareCardFormat;
  courseTitle: string;
  lessonTitle: string;
  studentName: string | null;
  score: number;
  maxScore: number;
  streak: number;
  level: number;
  petLabel: string | null;
  petSpecies?: PetSpecies | null;
  petStage?: PetStage | null;
  percent: number;
  cta: string;
}) {
  const og = format === "og";
  const square = format === "square";
  const petArtHeight = og ? 44 : square ? 62 : 82;
  const petArtWidth = Math.round((petArtHeight * 240) / 280);
  const petCaptionSize = og ? 16 : square ? 20 : 24;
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

  const pad = og ? 48 : square ? 60 : 72;
  const logo = og ? 62 : square ? 80 : 92;
  const appSize = og ? 30 : square ? 40 : 44;
  const tagSize = og ? 14 : square ? 18 : 21;
  const badgeSize = og ? 15 : square ? 19 : 23;
  const eyebrow = og ? 18 : square ? 25 : 29;
  const lessonSize = og ? 38 : square ? 49 : 55;
  const nameSize = og ? 19 : square ? 27 : 31;
  const scoreSize = og ? 104 : square ? 150 : 180;
  const scoreSub = og ? 24 : square ? 32 : 38;
  const subLine = og ? 17 : square ? 23 : 27;
  const statLabel = og ? 13 : square ? 17 : 21;
  const statValue = og ? 22 : square ? 31 : 37;
  const ctaSize = og ? 23 : square ? 31 : 36;
  const ctaSub = og ? 14 : square ? 18 : 21;
  const rowGap = og ? 12 : square ? 18 : 22;
  const ctaPad = og ? 18 : square ? 24 : 28;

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
        backgroundColor: "#0b1020",
        backgroundImage:
          "linear-gradient(160deg, #0b1020 0%, #1c1b52 55%, #0b1020 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -160,
          left: -120,
          width: 520,
          height: 520,
          borderRadius: 9999,
          background:
            "radial-gradient(circle, rgba(99,102,241,0.55) 0%, rgba(99,102,241,0) 68%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -220,
          right: -140,
          width: 560,
          height: 560,
          borderRadius: 9999,
          background:
            "radial-gradient(circle, rgba(16,185,129,0.32) 0%, rgba(16,185,129,0) 68%)",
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
              background: "linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)",
              color: "#ffffff",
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
                style={{ marginTop: 4, fontSize: tagSize, color: "#a5b4fc" }}
              />
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            padding: `${og ? 7 : 10}px ${og ? 16 : 22}px`,
            borderRadius: 9999,
            background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.2)",
            color: "#e0e7ff",
          }}
        >
          <OgRtlText text="نتیجهٔ کوییز" style={{ fontSize: badgeSize }} />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          position: "relative",
        }}
      >
        <OgRtlText
          text={courseTitle}
          style={{ fontSize: eyebrow, color: "#a5b4fc" }}
        />
        <OgRtlText
          text={lessonTitle}
          style={{
            marginTop: og ? 6 : 10,
            fontSize: lessonSize,
            fontWeight: 700,
            lineHeight: 1.45,
          }}
        />

        {studentName ? (
          <OgRtlText
            text={studentName}
            style={{
              marginTop: og ? 4 : 8,
              fontSize: nameSize,
              color: "#c7d2fe",
            }}
          />
        ) : null}

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            alignItems: "flex-end",
            marginTop: og ? 8 : 14,
          }}
        >
          <span style={{ fontSize: scoreSize, fontWeight: 700, lineHeight: 1 }}>
            {score}
          </span>
          <OgRtlText
            text={`از ${maxScore}`}
            style={{
              marginBottom: scoreSub * 0.45,
              marginRight: 12,
              fontSize: scoreSub,
              color: "#a5b4fc",
            }}
          />
        </div>
        <OgRtlText
          text={`${percent}٪ پاسخ درست`}
          style={{
            marginTop: 4,
            fontSize: subLine,
            color: "#e2e8f0",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            width: "100%",
            marginTop: og ? 14 : 24,
            gap: rowGap,
          }}
        >
          <Stat
            label="روز پیاپی"
            value={String(streak)}
            padding={og ? 8 : 14}
            labelSize={statLabel}
            valueSize={statValue}
          />
          <Stat
            label="سطح"
            value={String(level)}
            padding={og ? 8 : 14}
            labelSize={statLabel}
            valueSize={statValue}
          />
          {petLabel || petArt ? (
            <Stat
              label="پت"
              value={petLabel ?? ""}
              padding={og ? 8 : 14}
              labelSize={statLabel}
              valueSize={og ? 18 : square ? 22 : 26}
            >
              {petArt ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    marginTop: 2,
                  }}
                >
                  {/* Satori supports intrinsic img data URIs; next/image is not available there. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={petArt}
                    width={petArtWidth}
                    height={petArtHeight}
                    alt=""
                  />
                  {petLabel ? (
                    <OgRtlText
                      text={petLabel}
                      style={{
                        marginTop: 2,
                        fontSize: petCaptionSize,
                        fontWeight: 700,
                        lineHeight: 1.35,
                        textAlign: "center",
                      }}
                    />
                  ) : null}
                </div>
              ) : undefined}
            </Stat>
          ) : null}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          position: "relative",
          padding: `${ctaPad}px ${ctaPad + 6}px`,
          borderRadius: og ? 22 : 28,
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.18)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <OgRtlText
            text={cta}
            style={{ fontSize: ctaSize, fontWeight: 700 }}
          />
          <OgRtlText
            text="نارم؛ رایگان شروع کن"
            style={{ marginTop: 4, fontSize: ctaSub, color: "#a5b4fc" }}
          />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: og ? 44 : 58,
            height: og ? 44 : 58,
            borderRadius: 9999,
            background: "#4f46e5",
            fontSize: og ? 22 : 28,
            color: "#ffffff",
          }}
        >
          ←
        </div>
      </div>
    </div>
  );
}
