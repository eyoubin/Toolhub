import { ImageResponse } from "next/og";
import {
  SITE_NAME,
  SITE_TAGLINE,
  SOCIAL_IMAGE_ALT,
  SOCIAL_IMAGE_SIZE,
} from "@/lib/site";

export const alt = SOCIAL_IMAGE_ALT;
export const size = SOCIAL_IMAGE_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fcfcfd",
          color: "#151720",
          padding: "72px 82px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 560,
            height: 560,
            right: -130,
            top: -260,
            borderRadius: 9999,
            background: "#ebeef7",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            width: "100%",
            height: 6,
            display: "flex",
            background:
              "linear-gradient(90deg, #46d8ff 0%, #19f79a 38%, #e5ed38 72%, #ff9dec 100%)",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 22,
            fontSize: 38,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#0a0d16",
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              alignContent: "center",
              flexWrap: "wrap",
              gap: 5,
              borderRadius: 15,
              background: "#0a0d16",
            }}
          >
            <div style={{ width: 21, height: 21, borderRadius: 6, background: "#bfff5a" }} />
            <div style={{ width: 21, height: 21, borderRadius: 6, background: "#1a67fd" }} />
            <div style={{ width: 21, height: 21, borderRadius: 6, background: "#fcfcfd" }} />
            <div style={{ width: 21, height: 21, borderRadius: 6, background: "#1d2130" }} />
          </div>
          {SITE_NAME}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: 920,
            gap: 22,
          }}
        >
          <div
            style={{
              fontSize: 70,
              fontWeight: 750,
              lineHeight: 1.04,
              letterSpacing: "-0.045em",
              color: "#0a0d16",
            }}
          >
            {SITE_TAGLINE}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 27,
              lineHeight: 1.35,
              color: "#6b6d72",
            }}
          >
            Fast utilities for developers, analysts, marketers, and content teams.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            color: "#1d2130",
            fontSize: 22,
          }}
        >
          <span>Focused</span>
          <span style={{ color: "#d5d9e8" }}>•</span>
          <span>Transparent</span>
          <span style={{ color: "#d5d9e8" }}>•</span>
          <span>Free to use</span>
        </div>
      </div>
    ),
    size,
  );
}




