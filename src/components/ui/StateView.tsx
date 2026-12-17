import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlertCircle, Inbox } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { GlassButton } from "./GlassButton";
import { ShimmerSkeleton } from "./ShimmerSkeleton";

export interface StateViewProps {
  mode: "loading" | "empty" | "error";
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StateView({
  mode,
  title,
  description,
  actionLabel,
  onAction,
}: StateViewProps) {
  if (mode === "loading") {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingHint}>{title ?? "Memuat data StudioKit..."}</Text>
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
        <ShimmerSkeleton height={92} borderRadius={radius.lg} />
      </View>
    );
  }

  const isError = mode === "error";

  return (
    <View style={styles.card}>
      <View
        style={[
          styles.iconBox,
          isError ? styles.iconBoxError : styles.iconBoxEmpty,
        ]}
      >
        {isError ? (
          <AlertCircle size={22} color={colors.danger} strokeWidth={1.8} />
        ) : (
          <Inbox size={22} color={colors.textSecondary} strokeWidth={1.8} />
        )}
      </View>
      <Text style={styles.title}>
        {title ?? (isError ? "Gagal memuat data" : "Belum ada data")}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <View style={styles.actionWrap}>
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

const styles = StyleSheet.create({
  loadingWrap: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  loadingHint: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  card: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.lg,
    padding: spacing.xxl,
    alignItems: "center",
    gap: spacing.sm,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  iconBoxEmpty: {
    backgroundColor: colors.glassFillElevated,
  },
  iconBoxError: {
    backgroundColor: colors.dangerTint,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  description: {
    color: colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 300,
  },
  actionWrap: {
    marginTop: spacing.sm,
  },
});
