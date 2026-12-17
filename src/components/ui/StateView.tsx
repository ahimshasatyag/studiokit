import React from "react";
import { Text, View } from "react-native";
import { AlertCircle, Inbox } from "lucide-react-native";
import { colors, radius } from "@/theme/colors";
import { GlassButton } from "./GlassButton";
import { ShimmerSkeleton } from "./ShimmerSkeleton";

export interface StateViewProps {
  mode: "loading" | "empty" | "error";
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function StateView({
  mode,
  title,
  description,
  actionLabel,
  onAction,
  className = "",
}: StateViewProps) {
  if (mode === "loading") {
    return (
      <View className={`gap-3 py-2 ${className}`}>
        <Text className="text-surface/[0.68] text-[13px]">
          {title ?? "Memuat data StudioKit..."}
        </Text>
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
      </View>
    );
  }

  const isError = mode === "error";

  return (
    <View
      className={`bg-surface/[0.07] border border-surface/[0.14] rounded-2xl p-6 items-center gap-2 ${className}`}
    >
      <View
        className={`w-11 h-11 rounded-[14px] items-center justify-center mb-1 ${
          isError ? "bg-danger/[0.16]" : "bg-surface/[0.11]"
        }`}
      >
        {isError ? (
          <AlertCircle size={22} color={colors.danger} strokeWidth={1.8} />
        ) : (
          <Inbox size={22} color={colors.textSecondary} strokeWidth={1.8} />
        )}
      </View>

      <Text className="text-surface text-[16px] font-semibold text-center">
        {title ?? (isError ? "Gagal memuat data" : "Belum ada data")}
      </Text>

      {description ? (
        <Text className="text-surface/[0.68] text-[13.5px] leading-5 text-center max-w-[300px]">
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View className="mt-2">
          <GlassButton
            label={actionLabel}
            onPress={onAction}
            variant={isError ? "accent" : "primary"}
            compact
          />
        </View>
      ) : null}
    </View>
  );
}
