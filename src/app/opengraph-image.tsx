import { ImageResponse } from "next/og";

export const alt = "OpenRoof — Open source solar BESS proposal maker";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#18181b",
          borderLeft: "10px solid #b45309",
          color: "#fcfbf9",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0a0a0a",
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            OR
          </div>
          <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em" }}>
            OpenRoof
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.03em", maxWidth: 960 }}>
            Open source solar BESS proposal maker
          </div>
          <div style={{ fontSize: 28, color: "#a1a1aa", maxWidth: 900, lineHeight: 1.35 }}>
            PM Surya Ghar subsidy · 70:30 GST · 20 DISCOM packs · Sales &amp; Engineer PDFs
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, fontSize: 22 }}>
          <div style={{ background: "#ecfdf5", color: "#065f46", padding: "10px 20px", borderRadius: 999 }}>
            100% Privacy-First
          </div>
          <div style={{ background: "#262626", color: "#ffffff", padding: "10px 20px", borderRadius: 999 }}>
            Open Source (Apache-2.0)
          </div>
          <div style={{ background: "#262626", color: "#ffffff", padding: "10px 20px", borderRadius: 999 }}>
            No Sign-Up · Free
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
