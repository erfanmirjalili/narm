import { SHARE_CARD_SIZES } from "@/components/share-card-image";
import type { ArenaCardFormat, ArenaDimensionScore } from "@/domain/arena/types";
import { formatArenaNumber } from "@/domain/arena/format";

/**
 * `next/og` lays words out left-to-right even when a parent is RTL, while it
 * still shapes each Persian word correctly. Reverse word order for image text
 * only so the sentence reads right-to-left.
 */
function rtl(text: string): string {
  return text.split(/\s+/).filter(Boolean).reverse().join(" ");
}

export { SHARE_CARD_SIZES as ARENA_CARD_SIZES };

function Dimension({
  dimension,
  labelSize,
  valueSize,
  barHeight,
}: {
  dimension: ArenaDimensionScore;
  labelSize: number;
  valueSize: number;
  barHeight: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "48%",
        marginBottom: 14,
        padding: "14px 16px",
        borderRadius: 18,
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.12)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <span style={{ fontSize: labelSize, color: "#c7d2fe" }}>
          {rtl(dimension.label)}
        </span>
        <span style={{ fontSize: valueSize, fontWeight: 700 }}>
          {formatArenaNumber(dimension.value)}٪
        </span>
      </div>
      <div
        style={{
          display: "flex",
          width: "100%",
          height: barHeight,
          marginTop: 10,
          borderRadius: 999,
          overflow: "hidden",
          background: "rgba(255,255,255,0.12)",
        }}
      >
        <div
          style={{
            width: `${Math.max(4, Math.min(100, dimension.value))}%`,
            height: "100%",
            borderRadius: 999,
            background: "linear-gradient(90deg, #34d399 0%, #818cf8 100%)",
          }}
        />
      </div>
    </div>
  );
}

export function ArenaCardImage({
  format,
  scenarioTitle,
  scenarioEnglishTitle,
  score,
  verdictTitle,
  profileTitle,
  dimensions,
  cta,
}: {
  format: ArenaCardFormat;
  scenarioTitle: string;
  scenarioEnglishTitle: string;
  score: number;
  verdictTitle: string;
  profileTitle: string;
  dimensions: ArenaDimensionScore[];
  cta: string;
}) {
  const og = format === "og";
  const square = format === "square";

  const pad = og ? 46 : square ? 64 : 76;
  const logo = og ? 54 : square ? 72 : 84;
  const appSize = og ? 26 : square ? 34 : 38;
  const badgeSize = og ? 13 : square ? 16 : 18;
  const eyebrow = og ? 16 : square ? 21 : 24;
  const titleSize = og ? 38 : square ? 52 : 60;
  const scoreSize = og ? 96 : square ? 142 : 170;
  const scoreSub = og ? 24 : square ? 30 : 34;
  const verdictSize = og ? 20 : square ? 26 : 30;
  const profileSize = og ? 15 : square ? 19 : 21;
  const dimensionLabel = og ? 12 : square ? 15 : 17;
  const dimensionValue = og ? 18 : square ? 23 : 26;
  const barHeight = og ? 7 : square ? 9 : 10;
  const ctaSize = og ? 20 : square ? 27 : 31;
  const ctaSub = og ? 12 : square ? 15 : 17;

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
        backgroundColor: "#070b18",
        backgroundImage:
          "linear-gradient(155deg, #070b18 0%, #171a4a 52%, #070b18 100%)",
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
            "radial-gradient(circle, rgba(99,102,241,0.58) 0%, rgba(99,102,241,0) 68%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -220,
          right: -150,
          width: 600,
          height: 600,
          borderRadius: 9999,
          background:
            "radial-gradient(circle, rgba(52,211,153,0.34) 0%, rgba(52,211,153,0) 68%)",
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
              borderRadius: 20,
              background: "linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)",
              fontSize: logo * 0.42,
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            ن
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: appSize, fontWeight: 700, lineHeight: 1.2 }}>
              {rtl("نارم")}
            </span>
            <span style={{ marginTop: 4, fontSize: badgeSize, color: "#a5b4fc" }}>
              {rtl("آرنای طراحی سیستم")}
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: og ? "8px 14px" : "10px 18px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.16)",
            background: "rgba(255,255,255,0.07)",
            color: "#c7d2fe",
            fontSize: badgeSize,
            fontWeight: 700,
          }}
        >
          Narm Arena
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          justifyContent: "center",
          width: "100%",
          marginTop: og ? 18 : 28,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
          <span style={{ fontSize: eyebrow, color: "#a5b4fc", fontWeight: 700 }}>
            {scenarioEnglishTitle}
          </span>
          <span
            style={{
              marginTop: og ? 4 : 8,
              fontSize: titleSize,
              fontWeight: 700,
              lineHeight: 1.35,
            }}
          >
            {rtl(scenarioTitle)}
          </span>

          <div
            style={{
              display: "flex",
              flexDirection: "row-reverse",
              alignItems: "flex-end",
              justifyContent: "space-between",
              width: "100%",
              marginTop: og ? 12 : 20,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row-reverse",
                alignItems: "flex-end",
              }}
            >
              <span
                style={{
                  fontSize: scoreSize,
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: -2,
                }}
              >
                {formatArenaNumber(score)}
              </span>
              <span
                style={{
                  marginBottom: scoreSize * 0.16,
                  marginRight: 10,
                  fontSize: scoreSub,
                  color: "#a5b4fc",
                  fontWeight: 700,
                }}
              >
                {rtl("از ۱۰۰")}
              </span>
            </div>
            <span
              style={{
                marginBottom: scoreSize * 0.12,
                padding: og ? "8px 14px" : "10px 18px",
                borderRadius: 14,
                background: "rgba(52,211,153,0.16)",
                border: "1px solid rgba(52,211,153,0.32)",
                color: "#a7f3d0",
                fontSize: profileSize,
                fontWeight: 700,
              }}
            >
              {rtl(profileTitle)}
            </span>
          </div>

          <span
            style={{
              marginTop: og ? 6 : 10,
              fontSize: verdictSize,
              fontWeight: 700,
              color: "#e0e7ff",
            }}
          >
            {rtl(verdictTitle)}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row-reverse",
            flexWrap: "wrap",
            justifyContent: "space-between",
            width: "100%",
            marginTop: og ? 16 : 24,
          }}
        >
          {dimensions.map((dimension) => (
            <Dimension
              key={dimension.key}
              dimension={dimension}
              labelSize={dimensionLabel}
              valueSize={dimensionValue}
              barHeight={barHeight}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          marginTop: og ? 6 : 10,
          padding: og ? "14px 18px" : "18px 22px",
          borderRadius: 20,
          background: "rgba(255,255,255,0.07)",
          border: "1px solid rgba(255,255,255,0.13)",
          position: "relative",
        }}
      >
        <span style={{ fontSize: ctaSize, fontWeight: 700 }}>
          {rtl(cta)}
        </span>
        <span style={{ fontSize: ctaSub, color: "#a5b4fc" }}>
          {rtl("آرنای نارم · بدون ثبت‌نام")}
        </span>
      </div>
    </div>
  );
}
