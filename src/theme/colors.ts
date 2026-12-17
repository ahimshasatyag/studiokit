// StudioKit Japandi Glassmorphism Design Tokens
// WCAG AA verified on #000000 pure dark studio canvas.

export const colors = {
  // Core PRD palette
  base: "#000000",
  baseElevated: "#0A0A0A",
  surface: "#E0E0E0",
  accent: "#D4581C",
  accentSoft: "#FF935E",
  accentInk: "#000000", // 5.22:1 contrast on #D4581C (WCAG AA)

  // Text hierarchy
  textPrimary: "#E0E0E0", // 15.9:1 on #000000
  textSecondary: "rgba(224, 224, 224, 0.68)", // >6.5:1 on #000000, >5.5:1 on glass card
  textMuted: "rgba(224, 224, 224, 0.48)",

  // Controlled Japandi Glass & matte translucent surfaces
  glassFill: "rgba(224, 224, 224, 0.07)",
  glassFillElevated: "rgba(224, 224, 224, 0.11)",
  glassFillPressed: "rgba(224, 224, 224, 0.14)",
  glassBorder: "rgba(224, 224, 224, 0.14)",
  glassBorderStrong: "rgba(224, 224, 224, 0.24)",
  accentBorder: "rgba(255, 147, 94, 0.42)",
  accentTint: "rgba(212, 88, 28, 0.16)",
  accentSoftTint: "rgba(255, 147, 94, 0.14)",

  // Semantic status tokens (always paired with explicit text labels)
  danger: "#E5484D",
  dangerTint: "rgba(229, 72, 77, 0.16)",
  dangerBorder: "rgba(229, 72, 77, 0.36)",
  success: "#4ADE80",
  successTint: "rgba(74, 222, 128, 0.14)",
  successBorder: "rgba(74, 222, 128, 0.32)",
  warning: "#FF935E",
  warningTint: "rgba(255, 147, 94, 0.16)",
  warningBorder: "rgba(255, 147, 94, 0.36)",
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20, // 2xl card
  xl: 28, // 3xl hero / floating bar
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;
