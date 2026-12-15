import React from "react";
import type { z } from "zod";
import { normalizeWord, type KeywordHighlightProps } from "@yap/scene-schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useBeat, usePop, useTheme } from "../context";
import { IconBadge } from "../primitives";
import { CONTENT, EASE } from "../theme";

export const KeywordHighlight: React.FC<z.infer<typeof KeywordHighlightProps>> = ({ phrase, keywords, icon }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const words = phrase.split(/\s+/);
  const keyNorms = keywords.map((k) => k.split(/\s+/).map(normalizeWord));
  const hlFrames = keywords.map((_, i) => useBeat("highlightKeyword", i, keywords.length));
  const badge = usePop(0, { damping: 12 });
  return (
    <div
      style={{
        position: "absolute",
        top: CONTENT.top,
        bottom: 1920 - CONTENT.bottom,
        left: CONTENT.left,
        right: 1080 - CONTENT.right,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: t.font,
        textAlign: "center",
      }}
    >
      {icon && (
        <div style={{ transform: `scale(${badge}) rotate(${(1 - badge) * -30}deg)`, marginBottom: 70 }}>
          <IconBadge name={icon} size={200} tone="accent" />
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 28px", maxWidth: 900 }}>
        {words.map((w, i) => {
          const k = keyNorms.findIndex((ks) => ks.includes(normalizeWord(w)));
          const appear = interpolate(frame, [4 + i * 3, 18 + i * 3], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          });
          const hl =
            k >= 0
              ? interpolate(frame, [hlFrames[k], hlFrames[k] + 10], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: EASE,
                })
              : 0;
          return (
            <span
              key={i}
              style={{
                position: "relative",
                display: "inline-block",
                fontSize: 96,
                fontWeight: 800,
                letterSpacing: -2,
                lineHeight: 1.15,
                color: hl > 0.5 ? (t.name === "light" ? t.ink : "#16193A") : t.ink,
                opacity: appear,
                transform: `translateY(${(1 - appear) * 50}px) scale(${1 + hl * 0.06})`,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  left: -10,
                  right: -10,
                  top: "18%",
                  bottom: "6%",
                  background: t.accent,
                  opacity: 0.9,
                  borderRadius: 14,
                  transform: `scaleX(${hl})`,
                  transformOrigin: "left center",
                  zIndex: 0,
                }}
              />
              <span style={{ position: "relative", zIndex: 1 }}>{w}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
