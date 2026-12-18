import React from "react";
import { Text, View } from "react-native";
import { radius } from "@/theme/colors";
import { ShimmerSkeleton } from "./ShimmerSkeleton";
import { EmptyState, type EmptyStatePreset } from "./EmptyState";
import { ErrorState, type ErrorStatePreset } from "./ErrorState";

export interface StateViewProps {
  mode: "loading" | "empty" | "error";
  title?: string;
  description?: string;
  errorCode?: string;
  icon?: React.ReactNode;
  emptyPreset?: EmptyStatePreset;
  errorPreset?: ErrorStatePreset;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function StateView({
  mode,
  title,
  description,
  errorCode,
  icon,
  emptyPreset = "default",
  errorPreset = "default",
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

  if (mode === "error") {
    return (
      <ErrorState
        title={title}
        description={description}
        errorCode={errorCode}
        preset={errorPreset}
        icon={icon}
        retryLabel={actionLabel ?? "Coba Lagi"}
        onRetry={onAction}
        className={className}
      />
    );
  }

  return (
    <EmptyState
      title={title}
      description={description}
      preset={emptyPreset}
      icon={icon}
      actionLabel={actionLabel}
      onAction={onAction}
      className={className}
    />
  );
}
