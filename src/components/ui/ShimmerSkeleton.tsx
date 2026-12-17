import React, { useEffect } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { radius } from "@/theme/colors";
import { motion } from "@/theme/motion";

export interface ShimmerSkeletonProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export function ShimmerSkeleton({
  width = "100%",
  height,
  borderRadius = radius.md,
  className = "",
  style,
}: ShimmerSkeletonProps) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.85, { duration: 750, easing: motion.easingInOut }),
          withTiming(0.35, { duration: 750, easing: motion.easingInOut })
        ),
        -1,
        false
      )
    );
  }, [opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Memuat data"
      className={`bg-surface/[0.11] border border-surface/[0.06] ${className}`}
      style={[{ width, height, borderRadius }, animatedStyle, style]}
    />
  );
}
