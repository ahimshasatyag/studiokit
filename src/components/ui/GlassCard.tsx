import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { colors, radius } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useHaptics } from "@/hooks/useHaptics";

export interface GlassCardProps {
  children: React.ReactNode;
  variant?: "matte" | "glass" | "elevated";
  onPress?: () => void;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  radiusSize?: "md" | "lg" | "xl";
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const RADIUS_CLASS: Record<"md" | "lg" | "xl", string> = {
  md: "rounded-[14px]",
  lg: "rounded-2xl",
  xl: "rounded-3xl",
};

const BG_CLASS: Record<"matte" | "glass" | "elevated", string> = {
  matte: "bg-surface/[0.07]",
  glass: "bg-surface/[0.09]",
  elevated: "bg-surface/[0.11]",
};

export function GlassCard({
  children,
  variant = "matte",
  onPress,
  disabled = false,
  className = "",
  contentClassName = "",
  style,
  contentStyle,
  accessibilityLabel,
  accessibilityHint,
  radiusSize = "lg",
}: GlassCardProps) {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    borderColor:
      pressed.value > 0.5 ? colors.accentBorder : colors.glassBorder,
  }));

  const borderRadiusValue = radius[radiusSize];
  const cardClasses = [
    "border border-surface/[0.14] overflow-hidden",
    BG_CLASS[variant],
    RADIUS_CLASS[radiusSize],
    disabled ? "opacity-45" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const innerContent = (
    <>
      {variant === "glass" && Platform.OS !== "web" ? (
        <BlurView
          intensity={28}
          tint="dark"
          style={[StyleSheet.absoluteFill, { borderRadius: borderRadiusValue }]}
        />
      ) : null}
      <View className={`p-4 ${contentClassName}`} style={contentStyle}>
        {children}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View
        className={cardClasses}
        style={style}
        accessibilityLabel={accessibilityLabel}
      >
        {innerContent}
      </View>
    );
  }

  return (
    <AnimatedPressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      onPressIn={() => {
        pressed.set(1);
        if (!reducedMotion) {
          scale.set(withSpring(motion.pressScale, motion.springSnappy));
        }
        haptics.light();
      }}
      onPressOut={() => {
        pressed.set(0);
        if (!reducedMotion) {
          scale.set(withSpring(1, motion.springSnappy));
        }
      }}
      onPress={onPress}
      className={cardClasses}
      style={[animatedStyle, style]}
    >
      {innerContent}
    </AnimatedPressable>
  );
}
