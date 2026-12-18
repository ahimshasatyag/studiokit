import React from "react";
import { Text, View } from "react-native";
import {
  CalendarX2,
  CameraOff,
  Inbox,
  SearchX,
  WifiOff,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { GlassButton, type GlassButtonVariant } from "./GlassButton";

export type EmptyStatePreset =
  | "default"
  | "search"
  | "bookings"
  | "equipment"
  | "offline";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  preset?: EmptyStatePreset;
  icon?: React.ReactNode;
  actionLabel?: string;
  actionIcon?: React.ReactNode;
  actionVariant?: GlassButtonVariant;
  onAction?: () => void;
  className?: string;
}

function getPresetIcon(preset: EmptyStatePreset) {
  switch (preset) {
    case "search":
      return <SearchX size={26} color={colors.accentSoft} strokeWidth={1.75} />;
    case "bookings":
      return <CalendarX2 size={26} color={colors.accentSoft} strokeWidth={1.75} />;
    case "equipment":
      return <CameraOff size={26} color={colors.accentSoft} strokeWidth={1.75} />;
    case "offline":
      return <WifiOff size={26} color={colors.accentSoft} strokeWidth={1.75} />;
    case "default":
    default:
      return <Inbox size={26} color={colors.textSecondary} strokeWidth={1.75} />;
  }
}

export function EmptyState({
  title = "Belum ada data",
  description,
  preset = "default",
  icon,
  actionLabel,
  actionIcon,
  actionVariant = "primary",
  onAction,
  className = "",
}: EmptyStateProps) {
  return (
    <View
      accessibilityRole="text"
      className={`bg-surface/[0.07] border border-surface/[0.14] rounded-2xl px-6 py-7 items-center gap-2.5 ${className}`}
    >
      <View className="w-14 h-14 rounded-2xl bg-surface/[0.08] border border-surface/[0.14] items-center justify-center mb-1">
        {icon ?? getPresetIcon(preset)}
      </View>

      <Text className="text-surface text-[16px] font-semibold text-center">
        {title}
      </Text>

      {description ? (
        <Text className="text-surface/[0.66] text-[13.5px] leading-5 text-center max-w-[300px]">
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View className="mt-2">
          <GlassButton
            label={actionLabel}
            icon={actionIcon}
            variant={actionVariant}
            onPress={onAction}
            compact
          />
        </View>
      ) : null}
    </View>
  );
}
