import React from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  showDot?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const TONE_CLASSES: Record<
  BadgeTone,
  { container: string; text: string; dot: string }
> = {
  neutral: {
    container: "bg-surface/[0.07] border-surface/[0.14]",
    text: "text-surface",
    dot: "bg-surface/[0.68]",
  },
  accent: {
    container: "bg-accent/[0.16] border-accentSoft/[0.42]",
    text: "text-accentSoft",
    dot: "bg-accent",
  },
  success: {
    container: "bg-success/[0.14] border-success/[0.32]",
    text: "text-success",
    dot: "bg-success",
  },
  warning: {
    container: "bg-accentSoft/[0.16] border-accentSoft/[0.36]",
    text: "text-accentSoft",
    dot: "bg-accentSoft",
  },
  danger: {
    container: "bg-danger/[0.16] border-danger/[0.36]",
    text: "text-danger",
    dot: "bg-danger",
  },
};

export function StatusBadge({
  label,
  tone = "neutral",
  showDot = false,
  className = "",
  style,
}: StatusBadgeProps) {
  const palette = TONE_CLASSES[tone];

  return (
    <View
      className={[
        "flex-row items-center self-start gap-1.5 px-2.5 py-[5px] rounded-lg border",
        palette.container,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      accessibilityLabel={label}
    >
      {showDot ? (
        <View className={`w-1.5 h-1.5 rounded-full ${palette.dot}`} />
      ) : null}
      <Text
        className={`text-[12px] font-semibold tracking-[0.1px] ${palette.text}`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}
