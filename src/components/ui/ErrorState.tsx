import React from "react";
import { Text, View } from "react-native";
import {
  AlertTriangle,
  FileWarning,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { GlassButton } from "./GlassButton";

export type ErrorStatePreset =
  | "default"
  | "network"
  | "permission"
  | "notFound";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  errorCode?: string;
  preset?: ErrorStatePreset;
  icon?: React.ReactNode;
  retryLabel?: string;
  onRetry?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

function getPresetIcon(preset: ErrorStatePreset) {
  switch (preset) {
    case "network":
      return <WifiOff size={26} color={colors.danger} strokeWidth={1.8} />;
    case "permission":
      return <ShieldAlert size={26} color={colors.danger} strokeWidth={1.8} />;
    case "notFound":
      return <FileWarning size={26} color={colors.danger} strokeWidth={1.8} />;
    case "default":
    default:
      return <AlertTriangle size={26} color={colors.danger} strokeWidth={1.8} />;
  }
}

export function ErrorState({
  title = "Terjadi kendala saat memuat data",
  description,
  errorCode,
  preset = "default",
  icon,
  retryLabel = "Coba Lagi",
  onRetry,
  secondaryActionLabel,
  onSecondaryAction,
  className = "",
}: ErrorStateProps) {
  return (
    <View
      accessibilityRole="alert"
      className={`bg-surface/[0.07] border border-danger/[0.28] rounded-2xl px-6 py-7 items-center gap-2.5 ${className}`}
    >
      <View className="w-14 h-14 rounded-2xl bg-danger/[0.15] border border-danger/[0.32] items-center justify-center mb-1">
        {icon ?? getPresetIcon(preset)}
      </View>

      <Text className="text-surface text-[16px] font-semibold text-center">
        {title}
      </Text>

      {description ? (
        <Text className="text-surface/[0.68] text-[13.5px] leading-5 text-center max-w-[300px]">
          {description}
        </Text>
      ) : null}

      {errorCode ? (
        <Text className="text-surface/[0.45] text-[11.5px] font-medium">
          Kode: {errorCode}
        </Text>
      ) : null}

      {onRetry || (secondaryActionLabel && onSecondaryAction) ? (
        <View className="flex-row items-center gap-2.5 mt-2">
          {onRetry ? (
            <GlassButton
              label={retryLabel}
              variant="accent"
              compact
              onPress={onRetry}
              icon={
                <RefreshCw
                  size={15}
                  color={colors.accentSoft}
                  strokeWidth={2}
                />
              }
            />
          ) : null}
          {secondaryActionLabel && onSecondaryAction ? (
            <GlassButton
              label={secondaryActionLabel}
              variant="ghost"
              compact
              onPress={onSecondaryAction}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
