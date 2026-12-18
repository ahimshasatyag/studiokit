import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CheckCircle2, Wrench } from "lucide-react-native";
import { colors, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatDateTime,
  formatIDR,
  getMaintenanceStatusLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassInput } from "@/components/ui/GlassInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";

export default function MaintenanceScreen() {
  const haptics = useHaptics();
  const { canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const logs = useStudioStore((s) => s.maintenanceLogs);
  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);
  const updateMaintenanceStatus = useStudioStore((s) => s.updateMaintenanceStatus);

  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});

  if (showSkeleton) return <ListScreenSkeleton showBack showSearch={false} />;

  if (!canManageInventory) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Maintenance Unit" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Khusus Owner & Admin"
            description="Pengelolaan servis dan biaya perbaikan unit hanya tersedia untuk Owner atau Admin."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Maintenance Unit"
        subtitle="Pantau unit rusak dari QC check-in hingga siap sewa kembali"
        showBack
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {logs.length === 0 ? (
          <StateView
            mode="empty"
            title="Semua unit dalam kondisi sehat"
            description="Belum ada laporan kerusakan dari inspeksi QC."
            actionLabel="Buka Katalog"
            onAction={() => router.replace("/(tabs)/catalog")}
          />
        ) : (
          logs.map((log) => {
            const unit = units.find((u) => u.id === log.unit_id);
            const eq = equipments.find((e) => e.id === unit?.equipment_id);
            const costStr =
              costDrafts[log.id] !== undefined
                ? costDrafts[log.id]
                : String(log.repair_cost || "");

            return (
              <GlassCard key={log.id}>
                <View style={styles.stack}>
                  <View style={styles.rowBetween}>
                    <View style={styles.flex1}>
                      <Text style={styles.unitTitle}>
                        {eq?.name ?? "Unit"} · {unit?.serial_number ?? log.unit_id}
                      </Text>
                      <Text style={styles.dateText}>
                        Dilaporkan: {formatDateTime(log.created_at)}
                      </Text>
                    </View>
                    <StatusBadge
                      label={getMaintenanceStatusLabel(log.status)}
                      tone={
                        log.status === "resolved"
                          ? "success"
                          : log.status === "in_progress"
                            ? "warning"
                            : "danger"
                      }
                      showDot
                    />
                  </View>

                  <Text style={styles.issueText}>{log.issue_description}</Text>

                  {log.status !== "resolved" ? (
                    <>
                      <GlassInput
                        label="Estimasi / Biaya Servis (Rp)"
                        value={costStr}
                        onChangeText={(v) =>
                          setCostDrafts((prev) => ({ ...prev, [log.id]: v }))
                        }
                        keyboardType="numeric"
                        placeholder="Contoh: 450000"
                      />
                      <View style={styles.btnRow}>
                        {log.status === "open" ? (
                          <GlassButton
                            label="Mulai Servis"
                            variant="accent"
                            compact
                            style={styles.flex1}
                            icon={<Wrench size={15} color={colors.accentSoft} strokeWidth={1.9} />}
                            onPress={() => {
                              haptics.light();
                              const cost = Number(costStr.replace(/[^0-9]/g, "")) || 0;
                              updateMaintenanceStatus(log.id, "in_progress", cost);
                            }}
                          />
                        ) : null}
                        <GlassButton
                          label="Selesai & Kembalikan Tersedia"
                          compact
                          style={styles.flex1}
                          icon={<CheckCircle2 size={15} color={colors.accentInk} strokeWidth={2} />}
                          onPress={() => {
                            haptics.success();
                            const cost = Number(costStr.replace(/[^0-9]/g, "")) || 0;
                            updateMaintenanceStatus(log.id, "resolved", cost);
                          }}
                        />
                      </View>
                    </>
                  ) : (
                    <Text style={styles.resolvedText}>
                      Biaya servis: {formatIDR(log.repair_cost)} · Selesai{" "}
                      {formatDateTime(log.resolved_at)}
                    </Text>
                  )}
                </View>
              </GlassCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  pad: {
    padding: spacing.xl,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
    gap: spacing.md,
  },
  stack: {
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  unitTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  dateText: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  issueText: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  resolvedText: {
    color: colors.success,
    fontSize: 13,
    fontWeight: "500",
  },
});
