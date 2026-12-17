import { Easing } from "react-native-reanimated";

// Purposeful, responsive studio motion presets (150-260ms, 60fps)
export const motion = {
  spring: {
    damping: 20,
    stiffness: 140,
    mass: 0.9,
  },
  springSnappy: {
    damping: 22,
    stiffness: 260,
    mass: 0.8,
  },
  pressScale: 0.98,
  staggerMs: 40,
  enterMs: 220,
  exitMs: 160,
  easingOut: Easing.out(Easing.cubic),
  easingInOut: Easing.inOut(Easing.quad),
} as const;
