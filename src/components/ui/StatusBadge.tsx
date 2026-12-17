import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radius } from "@/theme/colors";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  showDot?: boolean;
  style?: StyleProp<ViewStyle>;
}

const toneMap: Record<
  BadgeTone,
  { bg: string; border: string; text: string; dot: string }
> = {
  neutral: {
    bg: colors.glassFill,
    border: colors.glassBorder,
    text: colors.textPrimary,
    dot: colors.textSecondary,
  },
  accent: {
    bg: colors.accentTint,
    border: colors.accentBorder,
    text: colors.accentSoft,
    dot: colors.accent,
  },
  success: {
    bg: colors.successTint,
    border: colors.successBorder,
    text: colors.success,
    dot: colors.success,
  },
  warning: {
    bg: colors.warningTint,
    border: colors.warningBorder,
    text: colors.accentSoft,
    dot: colors.accentSoft,
  },
  danger: {
    bg: colors.dangerTint,
    border: colors.dangerBorder,
    text: colors.danger,
    dot: colors.danger,
  },
};

export function StatusBadge({
  label,
  tone = "neutral",
  showDot = false,
  style,
}: StatusBadgeProps) {
  const palette = toneMap[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      accessibilityLabel={label}
    >
      {showDot ? (
        <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      ) : null}
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
});
