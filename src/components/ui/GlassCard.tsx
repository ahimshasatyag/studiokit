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
import { colors, radius, spacing } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useHaptics } from "@/hooks/useHaptics";

export interface GlassCardProps {
  children: React.ReactNode;
  variant?: "matte" | "glass" | "elevated";
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  radiusSize?: "md" | "lg" | "xl";
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function GlassCard({
  children,
  variant = "matte",
  onPress,
  disabled = false,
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

  const borderRadius = radius[radiusSize];
  const bgStyle =
    variant === "elevated"
      ? styles.elevatedBg
      : variant === "glass"
        ? styles.glassBg
        : styles.matteBg;

  const innerContent = (
    <>
      {variant === "glass" && Platform.OS !== "web" ? (
        <BlurView
          intensity={28}
          tint="dark"
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : null}
      <View style={[styles.content, contentStyle]}>{children}</View>
    </>
  );

  if (!onPress) {
    return (
      <View
        style={[styles.card, bgStyle, { borderRadius }, style]}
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
      style={[
        styles.card,
        bgStyle,
        { borderRadius },
        disabled && styles.disabled,
        animatedStyle,
        style,
      ]}
    >
      {innerContent}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
    overflow: "hidden",
  },
  matteBg: {
    backgroundColor: colors.glassFill,
  },
  glassBg: {
    backgroundColor: "rgba(224, 224, 224, 0.09)",
  },
  elevatedBg: {
    backgroundColor: colors.glassFillElevated,
  },
  content: {
    padding: spacing.lg,
  },
  disabled: {
    opacity: 0.45,
  },
});
