import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Calendar } from "react-native-calendars";
import { Camera, CheckSquare, Edit3, QrCode } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR, getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";

function getDateList(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  const cur = new Date(`${startIso.slice(0, 10)}T00:00:00`);
  const end = new Date(`${endIso.slice(0, 10)}T00:00:00`);
  let guard = 0;
  while (cur <= end && guard < 60) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export default function EquipmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, canManageInventory } = useAuth();
  const equipments = useStudioStore((s) => s.equipments);
  const categories = useStudioStore((s) => s.categories);
  const units = useStudioStore((s) => s.units);
  const bookings = useStudioStore((s) => s.bookings);

  const equipment = equipments.find((e) => e.id === id);
  const equipmentUnits = useMemo(
    () => units.filter((u) => u.equipment_id === id),
    [units, id]
  );

  const markedDates = useMemo(() => {
    const marks: Record<string, { marked?: boolean; dotColor?: string; selected?: boolean; selectedColor?: string }> = {};
    const unitIds = new Set(equipmentUnits.map((u) => u.id));
    for (const b of bookings) {
      if (!["pending", "approved", "active"].includes(b.status)) continue;
      if (!b.items.some((i) => unitIds.has(i.unit_id))) continue;
      for (const dateStr of getDateList(b.start_at, b.end_at)) {
        marks[dateStr] = {
          marked: true,
          dotColor: colors.accentSoft,
          selected: true,
          selectedColor: "rgba(212, 88, 28, 0.32)",
        };
      }
    }
    return marks;
  }, [bookings, equipmentUnits]);

  if (!equipment) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Detail Alat" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Alat tidak ditemukan"
            description="Model alat ini mungkin sudah dinonaktifkan atau tautan tidak valid."
            actionLabel="Kembali ke Katalog"
            onAction={() => router.replace("/(tabs)/catalog")}
          />
        </View>
      </View>
    );
  }

  const categoryName =
    categories.find((c) => c.id === equipment.category_id)?.name ?? "Alat Produksi";
  const availableUnits = equipmentUnits.filter((u) => u.status === "available");

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={equipment.name}
        subtitle={`${equipment.brand} · ${categoryName}`}
        showBack
        rightSlot={
          canManageInventory ? (
            <Pressable
              onPress={() => router.push(`/equipment/form?id=${equipment.id}`)}
              accessibilityRole="button"
              accessibilityLabel="Edit alat ini"
              style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
            >
              <Edit3 size={18} color={colors.textPrimary} strokeWidth={1.9} />
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Image */}
        <View style={styles.heroImageWrap}>
          {equipment.thumbnail_url ? (
            <Image
              source={{ uri: equipment.thumbnail_url }}
              style={styles.heroImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.heroPlaceholder}>
              <Camera size={36} color={colors.textMuted} strokeWidth={1.5} />
            </View>
          )}
        </View>

        {/* Pricing Summary Glass Card */}
        <GlassCard variant="glass" radiusSize="xl">
          <View style={styles.priceGrid}>
            <View style={styles.priceCol}>
              <Text style={styles.metaLabel}>Tarif Sewa</Text>
              <Text style={styles.priceBig}>{formatIDR(equipment.daily_rate)}</Text>
              <Text style={styles.metaSub}>per 24 jam</Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.priceCol}>
              <Text style={styles.metaLabel}>Deposit Standar</Text>
              <Text style={styles.priceSecondary}>{formatIDR(equipment.deposit_amount)}</Text>
              <Text style={styles.metaSub}>atau jaminan terverifikasi</Text>
            </View>
          </View>
        </GlassCard>

        {/* Specs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spesifikasi Teknis</Text>
          <GlassCard>
            <View style={styles.specList}>
              {Object.entries(equipment.specs).map(([k, v], idx) => (
                <View
                  key={k}
                  style={[styles.specRow, idx > 0 && styles.specRowBorder]}
                >
                  <Text style={styles.specKey}>{k}</Text>
                  <Text style={styles.specVal}>{v}</Text>
                </View>
              ))}
            </View>
          </GlassCard>
        </View>

        {/* Kit Checklist Template */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Kelengkapan Kit Standar ({equipment.kit_templates.length} item)
          </Text>
          <GlassCard>
            <View style={styles.kitList}>
              {equipment.kit_templates.map((kit) => (
                <View key={kit.id} style={styles.kitRow}>
                  <CheckSquare size={16} color={colors.accentSoft} strokeWidth={1.8} />
                  <Text style={styles.kitName}>{kit.item_name}</Text>
                  <Text style={styles.kitQty}>x{kit.qty_default}</Text>
                  {kit.is_critical ? (
                    <Text style={styles.critical}>Wajib</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </GlassCard>
        </View>

        {/* Physical Units by Serial Number */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Unit Fisik & Nomor Seri ({availableUnits.length} tersedia dari {equipmentUnits.length})
          </Text>
          {equipmentUnits.length === 0 ? (
            <StateView
              mode="empty"
              title="Belum ada unit fisik terdaftar"
              description="Tambahkan nomor seri dan kode QR unit agar alat ini bisa dijadwalkan sewa."
              actionLabel={canManageInventory ? "Tambah Unit" : undefined}
              onAction={
                canManageInventory
                  ? () => router.push(`/equipment/form?id=${equipment.id}`)
                  : undefined
              }
            />
          ) : (
            <View style={styles.unitStack}>
              {equipmentUnits.map((u) => (
                <GlassCard
                  key={u.id}
                  onPress={() => router.push(`/unit/${u.id}`)}
                  contentStyle={styles.unitRow}
                >
                  <View style={styles.unitIcon}>
                    <QrCode size={18} color={colors.accentSoft} strokeWidth={1.8} />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.unitSerial}>{u.serial_number}</Text>
                    <Text style={styles.unitQr}>QR: {u.qr_code}</Text>
                  </View>
                  <StatusBadge
                    label={getUnitStatusLabel(u.status)}
                    tone={
                      u.status === "available"
                        ? "success"
                        : u.status === "rented"
                          ? "accent"
                          : "danger"
                    }
                    showDot
                  />
                </GlassCard>
              ))}
            </View>
          )}
        </View>

        {/* Availability Calendar */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Kalender Jadwal Terpakai</Text>
          <View style={styles.calendarCard}>
            <Calendar
              markedDates={markedDates}
              theme={{
                calendarBackground: "transparent",
                monthTextColor: colors.textPrimary,
                dayTextColor: colors.textPrimary,
                textDisabledColor: colors.textMuted,
                todayTextColor: colors.accentSoft,
                arrowColor: colors.accentSoft,
                textSectionTitleColor: colors.textSecondary,
              }}
            />
            <Text style={styles.calendarHint}>
              Tanggal bertanda oranye memiliki booking aktif/menunggu. Sistem tetap memvalidasi konflik per nomor seri unit.
            </Text>
          </View>
        </View>
      </ScrollView>

      {user?.role !== "staff_qc" ? (
        <View style={styles.stickyBar}>
          <GlassButton
            label={
              equipmentUnits.length > 0
                ? "Ajukan Sewa Alat Ini"
                : "Belum Ada Unit Tersedia"
            }
            disabled={equipmentUnits.length === 0}
            onPress={() => router.push(`/booking/create?equipmentId=${equipment.id}`)}
            fullWidth
          />
        </View>
      ) : null}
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
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.75,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 110,
    gap: spacing.xl,
  },
  heroImageWrap: {
    width: "100%",
    height: 220,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.baseElevated,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  heroImage: {
    width: "100%",
    height: 220,
  },
  heroPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  priceGrid: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  priceCol: {
    flex: 1,
    gap: 3,
  },
  dividerV: {
    width: 1,
    height: 48,
    backgroundColor: colors.glassBorder,
  },
  metaLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  priceBig: {
    color: colors.accentSoft,
    fontSize: 20,
    fontWeight: "700",
  },
  priceSecondary: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  metaSub: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
  specList: {
    gap: spacing.sm,
  },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: 6,
  },
  specRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  specKey: {
    color: colors.textSecondary,
    fontSize: 13.5,
  },
  specVal: {
    color: colors.textPrimary,
    fontSize: 13.5,
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },
  kitList: {
    gap: spacing.md,
  },
  kitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  kitName: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
  },
  kitQty: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  critical: {
    color: colors.accentSoft,
    fontSize: 11,
    fontWeight: "600",
    backgroundColor: colors.accentSoftTint,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  unitStack: {
    gap: spacing.sm,
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  unitIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    alignItems: "center",
    justifyContent: "center",
  },
  flex1: {
    flex: 1,
  },
  unitSerial: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "600",
  },
  unitQr: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  calendarCard: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  calendarHint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: spacing.xs,
  },
  stickyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 28,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
});
