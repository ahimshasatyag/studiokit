import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ClipboardCheck, QrCode, Trash2 } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatDateTime,
  formatShortDate,
  getBookingStatusLabel,
  getUnitStatusLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { DetailCardSkeleton } from "@/components/ui/ScreenSkeletons";
import type { UnitStatus } from "@/types/database";

const UNIT_STATUSES: UnitStatus[] = ["available", "rented", "maintenance", "retired"];

export default function UnitDetailScreen() {
  const { unitId } = useLocalSearchParams<{ unitId: string }>();
  const haptics = useHaptics();
  const { canManageInventory, canInspectQc } = useAuth();
  const showSkeleton = useFocusSkeleton();

  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);
  const bookings = useStudioStore((s) => s.bookings);
  const inspections = useStudioStore((s) => s.inspections);
  const updateUnitStatus = useStudioStore((s) => s.updateUnitStatus);
  const deleteUnit = useStudioStore((s) => s.deleteUnit);

  const [feedback, setFeedback] = useState<string | null>(null);

  const unit = units.find((u) => u.id === unitId);
  if (showSkeleton) return <DetailCardSkeleton />;
  if (!unit) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Detail Unit" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Unit fisik tidak ditemukan"
            description="Pastikan kode QR atau nomor seri terdaftar di inventaris StudioKit."
            actionLabel="Kembali ke Scanner"
            onAction={() => router.replace("/(tabs)/scan")}
          />
        </View>
      </View>
    );
  }

  const equipment = equipments.find((e) => e.id === unit.equipment_id);
  const unitBookings = bookings.filter((b) =>
    b.items.some((item) => item.unit_id === unit.id)
  );
  const activeBooking = unitBookings.find(
    (b) => b.status === "approved" || b.status === "active"
  );
  const activeBookingItem = activeBooking?.items.find((i) => i.unit_id === unit.id);
  const unitInspections = inspections.filter((i) => i.unit_id === unit.id);

  const handleStatusChange = async (next: UnitStatus) => {
    haptics.light();
    setFeedback(null);
    const res = await updateUnitStatus(unit.id, next);
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal mengubah status.");
      return;
    }
    setFeedback(`Status unit diperbarui menjadi ${getUnitStatusLabel(next)}.`);
  };

  const handleDeleteAttempt = async () => {
    setFeedback(null);
    const res = await deleteUnit(unit.id);
    if (!res.ok) {
      haptics.error();
      setFeedback(res.error ?? "Gagal menghapus unit.");
      return;
    }
    haptics.success();
    router.back();
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={unit.qr_code}
        subtitle={`${equipment?.name ?? "Unit"} · ${unit.serial_number}`}
        showBack
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* QR Identity Glass Card */}
        <GlassCard variant="glass" radiusSize="xl">
          <View style={styles.qrHeader}>
            <View style={styles.qrIconBox}>
              <QrCode size={32} color={colors.accentSoft} strokeWidth={1.7} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.serialText}>{unit.serial_number}</Text>
              <Text style={styles.modelText}>{equipment?.name}</Text>
              <View style={styles.badgeWrap}>
                <StatusBadge
                  label={getUnitStatusLabel(unit.status)}
                  tone={
                    unit.status === "available"
                      ? "success"
                      : unit.status === "rented"
                        ? "accent"
                        : "danger"
                  }
                  showDot
                />
              </View>
            </View>
          </View>
        </GlassCard>

        {/* Active Booking QC Action (Scan QR -> Direct Check-out / Check-in) */}
        {activeBooking && activeBookingItem ? (
          <GlassCard>
            <View style={styles.stack}>
              <Text style={styles.sectionTitle}>Transaksi Aktif Unit Ini</Text>
              <Text style={styles.bodyText}>
                {activeBooking.booking_code} · {activeBooking.renter_name}
              </Text>
              <Text style={styles.mutedText}>
                {formatShortDate(activeBooking.start_at)} s.d. {formatShortDate(activeBooking.end_at)} ·{" "}
                Status: {getBookingStatusLabel(activeBooking.status)}
              </Text>
              <View style={styles.actionRow}>
                <GlassButton
                  label="Detail Booking"
                  variant="ghost"
                  compact
                  onPress={() => router.push(`/booking/${activeBooking.id}`)}
                  style={styles.flex1}
                />
                {canInspectQc ? (
                  <GlassButton
                    label={
                      activeBooking.status === "approved"
                        ? "Mulai Check-out QC"
                        : "Mulai Check-in QC"
                    }
                    compact
                    onPress={() =>
                      router.push(
                        `/qc/${activeBookingItem.id}?type=${
                          activeBooking.status === "approved" ? "checkout" : "checkin"
                        }`
                      )
                    }
                    icon={<ClipboardCheck size={16} color={colors.accentInk} strokeWidth={2} />}
                    style={styles.flex1}
                  />
                ) : null}
              </View>
            </View>
          </GlassCard>
        ) : null}

        {/* Owner/Admin Status & Soft Delete Controls */}
        {canManageInventory ? (
          <GlassCard>
            <View style={styles.stack}>
              <Text style={styles.sectionTitle}>Kontrol Status Unit (Owner/Admin)</Text>
              <View style={styles.statusGrid}>
                {UNIT_STATUSES.map((st) => {
                  const active = unit.status === st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => handleStatusChange(st)}
                      style={[styles.statusChip, active && styles.statusChipActive]}
                    >
                      <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                        {getUnitStatusLabel(st)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
              <GlassButton
                label="Hapus Unit Permanen"
                variant="danger"
                compact
                onPress={handleDeleteAttempt}
                icon={<Trash2 size={15} color={colors.danger} strokeWidth={1.9} />}
              />
            </View>
          </GlassCard>
        ) : null}

        {/* QC Inspection History */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Riwayat Inspeksi QC ({unitInspections.length})
          </Text>
          {unitInspections.length === 0 ? (
            <StateView
              mode="empty"
              title="Belum ada riwayat inspeksi QC"
              description="Riwayat check-out dan check-in untuk nomor seri ini akan tercatat otomatis."
            />
          ) : (
            unitInspections.map((qc) => (
              <GlassCard key={qc.id}>
                <View style={styles.stackSm}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.qcTitle}>
                      QC {qc.type === "checkout" ? "Check-out" : "Check-in"}
                    </Text>
                    <StatusBadge
                      label={
                        qc.overall_condition === "good"
                          ? "Kondisi Baik"
                          : qc.overall_condition === "minor_issue"
                            ? "Catatan Minor"
                            : "Rusak"
                      }
                      tone={
                        qc.overall_condition === "good"
                          ? "success"
                          : qc.overall_condition === "minor_issue"
                            ? "warning"
                            : "danger"
                      }
                    />
                  </View>
                  <Text style={styles.mutedText}>
                    Inspektor: {qc.inspector_name} · Penerima: {qc.signature_url ?? "-"}
                  </Text>
                  <Text style={styles.mutedText}>
                    Waktu perangkat: {formatDateTime(qc.captured_at_device)}
                  </Text>
                  {qc.notes ? <Text style={styles.bodyText}>{qc.notes}</Text> : null}
                </View>
              </GlassCard>
            ))
          )}
        </View>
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
    gap: spacing.lg,
  },
  qrHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  qrIconBox: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  flex1: {
    flex: 1,
  },
  serialText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  modelText: {
    color: colors.textSecondary,
    fontSize: 13.5,
    marginTop: 2,
  },
  badgeWrap: {
    marginTop: spacing.sm,
  },
  stack: {
    gap: spacing.md,
  },
  stackSm: {
    gap: 6,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  bodyText: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  mutedText: {
    color: colors.textSecondary,
    fontSize: 12.5,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  statusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  statusChip: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
    justifyContent: "center",
  },
  statusChipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  statusChipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  statusChipTextActive: {
    color: colors.accentSoft,
  },
  feedbackText: {
    color: colors.accentSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qcTitle: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "600",
  },
});
