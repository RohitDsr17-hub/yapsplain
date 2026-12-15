import { loadFont } from "@remotion/google-fonts/Poppins";
import type { ThemeName } from "@yap/scene-schema";
import { Easing } from "remotion";

const { fontFamily } = loadFont("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });

export interface Theme {
  name: ThemeName;
  font: string;
  bg: string;
  bgDeep: string;
  surface: string;
  ink: string;
  muted: string;
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  line: string;
  captionBg: string;
  captionInk: string;
  shadow: string;
}

/** One palette, two themes: one primary (blue), one accent (orange), neutrals. */
export const THEMES: Record<ThemeName, Theme> = {
  light: {
    name: "light",
    font: fontFamily,
    bg: "#F6F4EE",
    bgDeep: "#ECE7DA",
    surface: "#FFFFFF",
    ink: "#16193A",
    muted: "#676B88",
    primary: "#3557F5",
    primarySoft: "#DFE5FF",
    accent: "#FF7A2F",
    accentSoft: "#FFE5D4",
    line: "#D5D0C2",
    captionBg: "rgba(22,25,58,0.88)",
    captionInk: "#FFFFFF",
    shadow: "0 18px 40px rgba(22,25,58,0.10)",
  },
  dark: {
    name: "dark",
    font: fontFamily,
    bg: "#0E1024",
    bgDeep: "#161A3A",
    surface: "#1B1F44",
    ink: "#F4F2EB",
    muted: "#A2A6C8",
    primary: "#7891FF",
    primarySoft: "#252D66",
    accent: "#FF9A55",
    accentSoft: "#4A2E24",
    line: "#2E3466",
    captionBg: "rgba(244,242,235,0.94)",
    captionInk: "#16193A",
    shadow: "0 18px 40px rgba(0,0,0,0.35)",
  },
};

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** Layout of the 1080x1920 frame. Captions own the band below CONTENT.bottom. */
export const FRAME = { width: 1080, height: 1920 };
export const HEADLINE = { top: 230, height: 190 };
export const CONTENT = { top: 440, bottom: 1380, left: 90, right: 990 };
export const CAPTIONS = { top: 1440, bottom: 1660 };
