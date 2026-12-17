import { ImageResponse } from "next/og";

import services from "@/lib/server/services";

export const alt = "MeterSift LLM cost audit — savings summary";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Dynamically generated Open Graph / X card image showing the savings figure. */
export default async function Image({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const share = await services.getStore().getShareByPublicId(publicId);
  if (!share || share.revokedAt !== null) {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f5f0",
          color: "#1a1d1c",
          fontSize: 48,
          fontWeight: 600,
        }}
      >
        MeterSift — report not found
      </div>,
      { ...size },
    );
  }

  const report = share.sanitizedResult;
  const subtitle = `${usd(report.totals.currentMonthlyUsd)} → ${usd(report.totals.optimizedMonthlyUsd)} monthly · ${usd(report.totals.annualSavingsUsd)} a year`;
  const footnote = `${report.lines.length} workload${report.lines.length === 1 ? "" : "s"} · ${report.toolCount} provider${report.toolCount === 1 ? "" : "s"} · deterministic, sourced pricing`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        background: "#141a18",
        color: "#ffffff",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>
          MeterSift
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.6)" }}>
          {`LLM cost audit · prices checked ${report.pricingCheckedAt}`}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.7)" }}>
          Potential savings
        </div>
        <div
          style={{
            display: "flex",
            position: "relative",
            lineHeight: 1.0,
            // satori misplaces baseline alignment for mixed-size text, so the suffix
            // is positioned absolutely and the offset was tuned by pixel measurement
            // against the rendered PNG (docs/VISUAL_QA_REPORT.md).
            minHeight: 132,
          }}
        >
          <div style={{ display: "flex", fontSize: 132, fontWeight: 800, color: "#7ee2c3" }}>
            {usd(report.totals.monthlySavingsUsd)}
          </div>
          <div
            style={{
              position: "absolute",
              left: 432,
              bottom: 5,
              display: "flex",
              fontSize: 44,
              fontWeight: 600,
              color: "rgba(255,255,255,0.7)",
            }}
          >
            /month
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "rgba(255,255,255,0.82)" }}>
          {subtitle}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.62)" }}>
          {footnote}
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#7ee2c3", fontWeight: 600 }}>
          metersift · free audit
        </div>
      </div>
    </div>,
    { ...size },
  );
}
