import React from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { colors } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useHaptics } from "@/hooks/useHaptics";

export type GlassButtonVariant = "primary" | "accent" | "ghost" | "danger";

export interface GlassButtonProps {
  label: string;
  onPress: () => void;
  variant?: GlassButtonVariant;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  compact?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const VARIANT_CLASSES: Record<GlassButtonVariant, string> = {
  primary: "bg-accent border-accent",
  accent: "bg-accentSoft/[0.14] border-accentSoft/[0.42]",
  ghost: "bg-surface/[0.07] border-surface/[0.14]",
  danger: "bg-danger/[0.16] border-danger/[0.36]",
};

const TEXT_CLASSES: Record<GlassButtonVariant, string> = {
  primary: "text-accentInk",
  accent: "text-accentSoft",
  ghost: "text-surface",
  danger: "text-danger",
};

export function GlassButton({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  compact = false,
  className = "",
  style,
  accessibilityHint,
}: GlassButtonProps) {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const spinnerColor =
    variant === "primary"
      ? colors.accentInk
      : variant === "danger"
        ? colors.danger
        : variant === "accent"
          ? colors.accentSoft
          : colors.textPrimary;

  return (
    <AnimatedPressable
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPressIn={() => {
        if (!reducedMotion) {
          scale.set(withSpring(motion.pressScale, motion.springSnappy));
        }
        haptics.light();
      }}
      onPressOut={() => {
        if (!reducedMotion) {
          scale.set(withSpring(1, motion.springSnappy));
        }
      }}
      onPress={onPress}
      className={[
        "rounded-[14px] border items-center justify-center",
        compact ? "min-h-[44px] px-4 py-2" : "min-h-[48px] px-5 py-3",
        VARIANT_CLASSES[variant],
        fullWidth ? "w-full" : "",
        isDisabled ? "opacity-[0.42]" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={[animatedStyle, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <View className="flex-row items-center justify-center gap-2">
          {icon ? <View className="items-center justify-center">{icon}</View> : null}
          <Text
            className={`text-[15px] font-semibold tracking-[0.1px] ${TEXT_CLASSES[variant]}`}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}
