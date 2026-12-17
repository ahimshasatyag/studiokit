import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import {
  Camera,
  ChevronRight,
  Clock,
  CloudOff,
  QrCode,
  ShieldAlert,
  Wrench,
} from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useAuth } from "@/hooks/useAuth";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
  getRoleLabel,
} from "@/lib/format";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { user, isDemoMode, canManageInventory, canVerifyGuarantees } = useAuth();
  const { pendingCount, simulatedOffline } = useOfflineQueue();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);
  const maintenanceLogs = useStudioStore((s) => s.maintenanceLogs);

  const today = getTodayIso();

  const scopedBookings = useMemo(() => {
    if (!user) return [];
    if (user.role === "renter") {
      return bookings.filter((b) => b.renter_id === user.id);
    }
    return bookings;
  }, [bookings, user]);

  const metrics = useMemo(() => {
    const activeRentals = scopedBookings.filter((b) => b.status === "active").length;
    const dueToday = scopedBookings.filter(
      (b) => b.status === "active" && b.end_at.slice(0, 10) === today
    ).length;
    const overdue = scopedBookings.filter(
      (b) => b.status === "active" && b.end_at.slice(0, 10) < today
    ).length;
    const pendingGuarantee = scopedBookings.filter(
      (b) => b.guarantee.status === "pending" && b.status !== "cancelled"
    ).length;
    const inMaintenance = units.filter((u) => u.status === "maintenance").length;
    return { activeRentals, dueToday, overdue, pendingGuarantee, inMaintenance };
  }, [scopedBookings, today, units]);

  const priorityBookings = useMemo(() => {
    if (!user) return [];
    if (user.role === "owner" || user.role === "admin") {
      return scopedBookings
        .filter((b) => b.guarantee.status === "pending" || b.status === "active")
        .slice(0, 4);
    }
    if (user.role === "staff_qc") {
      return scopedBookings
        .filter((b) => b.status === "approved" || b.status === "active")
        .slice(0, 4);
    }
    return scopedBookings.slice(0, 4);
  }, [scopedBookings, user]);

  const getEquipmentName = (equipmentId: string) =>
    equipments.find((e) => e.id === equipmentId)?.name ?? "Alat Produksi";

  if (!user) return null;

  const heroTitle =
    user.role === "staff_qc"
      ? `${metrics.dueToday} unit jatuh tempo check-in hari ini`
      : user.role === "renter"
        ? metrics.activeRentals > 0
          ? `${metrics.activeRentals} sewa sedang berlangsung`
          : "Siap mulai produksi berikutnya"
        : metrics.pendingGuarantee > 0
          ? `${metrics.pendingGuarantee} jaminan menunggu verifikasi`
          : `${metrics.activeRentals} transaksi sewa sedang aktif`;

  const heroDescription =
    user.role === "staff_qc"
      ? "Pindai QR unit untuk memulai checklist check-out atau verifikasi pengembalian."
      : user.role === "renter"
        ? "Cek ketersediaan unit per nomor seri dan ajukan sewa dengan jaminan transparan."
        : "Periksa kelayakan penjamin, batas plafon admin, dan jadwal jatuh tempo unit.";

  return (
    <ScrollView
      style={styles.root}
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, 16) + 12,
          paddingBottom: 120,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header row */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>{user.full_name}</Text>
          <View style={styles.roleLine}>
            <StatusBadge label={getRoleLabel(user.role)} tone="accent" />
            {isDemoMode ? (
              <StatusBadge label="Mode Demo Lokal" tone="neutral" />
            ) : null}
          </View>
        </View>
        {canManageInventory ? (
          <GlassCard
            onPress={() => router.push("/maintenance")}
            radiusSize="md"
            contentStyle={styles.maintBtn}
            accessibilityLabel="Buka daftar maintenance unit"
          >
            <Wrench size={18} color={colors.accentSoft} strokeWidth={1.85} />
            <Text style={styles.maintCount}>
              {maintenanceLogs.filter((m) => m.status !== "resolved").length}
            </Text>
          </GlassCard>
        ) : null}
      </View>

      {/* Offline queue banner if active */}
      {(pendingCount > 0 || simulatedOffline) ? (
        <GlassCard
          onPress={() => router.push("/(tabs)/profile")}
          radiusSize="md"
          contentStyle={styles.offlineBanner}
          accessibilityLabel="Kelola antrean sinkronisasi offline"
        >
          <CloudOff size={18} color={colors.accentSoft} strokeWidth={1.85} />
          <View style={styles.flex1}>
            <Text style={styles.offlineTitle}>
              {simulatedOffline
                ? "Simulasi Offline Aktif"
                : `${pendingCount} inspeksi QC menunggu sinkronisasi`}
            </Text>
            <Text style={styles.offlineSub}>
              Ketuk untuk mengelola antrean lokal di halaman Profil.
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} strokeWidth={1.8} />
        </GlassCard>
      ) : null}

      {/* Focal Glass Hero Card (Controlled BlurView dose #1) */}
      <GlassCard variant="glass" radiusSize="xl" contentStyle={styles.heroContent}>
        <Text style={styles.heroTitle}>{heroTitle}</Text>
        <Text style={styles.heroDesc}>{heroDescription}</Text>

        <View style={styles.heroActions}>
          {user.role === "staff_qc" ? (
            <GlassButton
              label="Mulai Scan QR"
              onPress={() => router.push("/(tabs)/scan")}
              icon={<QrCode size={18} color={colors.accentInk} strokeWidth={2} />}
              fullWidth
            />
          ) : user.role === "renter" ? (
            <GlassButton
              label="Pilih Alat di Katalog"
              onPress={() => router.push("/(tabs)/catalog")}
              icon={<Camera size={18} color={colors.accentInk} strokeWidth={2} />}
              fullWidth
            />
          ) : (
            <View style={styles.dualRow}>
              <GlassButton
                label="Tinjau Booking"
                onPress={() => router.push("/(tabs)/bookings")}
                style={styles.flex1}
              />
              <GlassButton
                label="Scan QC"
                variant="ghost"
                onPress={() => router.push("/(tabs)/scan")}
                icon={<QrCode size={17} color={colors.textPrimary} strokeWidth={1.9} />}
              />
            </View>
          )}
        </View>
      </GlassCard>

      {/* Live studio status summary strip (compact, non-template, live store values) */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Ringkasan Operasional</Text>
        <View style={styles.metricStrip}>
          <View style={styles.metricRow}>
            <View style={styles.metricCell}>
              <Text style={styles.metricValue}>{metrics.activeRentals}</Text>
              <Text style={styles.metricLabel}>Sewa Aktif</Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, metrics.dueToday > 0 && styles.accentText]}>
                {metrics.dueToday}
              </Text>
              <Text style={styles.metricLabel}>Jatuh Tempo</Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, metrics.overdue > 0 && styles.dangerText]}>
                {metrics.overdue}
              </Text>
              <Text style={styles.metricLabel}>Terlambat</Text>
            </View>
          </View>

          <View style={styles.dividerH} />

          <View style={styles.metricRow}>
            <View style={styles.metricCell}>
              <Text
                style={[
                  styles.metricValue,
                  metrics.pendingGuarantee > 0 && styles.accentText,
                ]}
              >
                {metrics.pendingGuarantee}
              </Text>
              <Text style={styles.metricLabel}>Cek Jaminan</Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.metricCell}>
              <Text
                style={[
                  styles.metricValue,
                  metrics.inMaintenance > 0 && styles.dangerText,
                ]}
              >
                {metrics.inMaintenance}
              </Text>
              <Text style={styles.metricLabel}>Maintenance</Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.metricCell}>
              <Text style={styles.metricValue}>
                {units.filter((u) => u.status === "available").length}
              </Text>
              <Text style={styles.metricLabel}>Unit Siap</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Priority action queue */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>
            {canVerifyGuarantees
              ? "Perlu Tindakan & Pantauan"
              : user.role === "staff_qc"
                ? "Antrean Serah-Terima QC"
                : "Transaksi Terbaru Anda"}
          </Text>
        </View>

        {priorityBookings.length === 0 ? (
          <StateView
            mode="empty"
            title="Tidak ada antrean mendesak"
            description={
              user.role === "renter"
                ? "Belum ada pengajuan sewa. Pilih alat di katalog untuk menjadwalkan sewa."
                : "Semua verifikasi jaminan dan jadwal serah-terima sudah tertangani."
            }
            actionLabel={user.role === "renter" ? "Buka Katalog" : "Lihat Semua Sewa"}
            onAction={() =>
              router.push(user.role === "renter" ? "/(tabs)/catalog" : "/(tabs)/bookings")
            }
          />
        ) : (
          <View style={styles.listStack}>
            {priorityBookings.map((booking, index) => {
              const firstItem = booking.items[0];
              const isDueToday =
                booking.status === "active" && booking.end_at.slice(0, 10) === today;
              return (
                <Animated.View
                  key={booking.id}
                  entering={
                    reducedMotion
                      ? undefined
                      : FadeInDown.delay(index * motion.staggerMs).duration(motion.enterMs)
                  }
                >
                  <GlassCard
                    onPress={() => router.push(`/booking/${booking.id}`)}
                    accessibilityLabel={`Buka detail booking ${booking.booking_code}`}
                  >
                    <View style={styles.bookingTop}>
                      <View style={styles.flex1}>
                        <Text style={styles.bookingCode}>{booking.booking_code}</Text>
                        <Text style={styles.bookingItemName} numberOfLines={1}>
                          {firstItem ? getEquipmentName(firstItem.equipment_id) : "Alat Produksi"}
                        </Text>
                      </View>
                      <StatusBadge
                        label={getBookingStatusLabel(booking.status)}
                        tone={
                          booking.status === "active"
                            ? "accent"
                            : booking.status === "pending"
                              ? "warning"
                              : "success"
                        }
                        showDot
                      />
                    </View>

                    <View style={styles.bookingMetaRow}>
                      <View style={styles.metaInline}>
                        <Clock size={14} color={colors.textSecondary} strokeWidth={1.8} />
                        <Text style={styles.metaText}>
                          {formatShortDate(booking.start_at)} s.d. {formatShortDate(booking.end_at)}
                        </Text>
                      </View>
                      {isDueToday ? (
                        <Text style={styles.dueTag}>Jatuh tempo hari ini</Text>
                      ) : null}
                    </View>

                    <View style={styles.bookingFooter}>
                      <GuaranteeBadge
                        guarantee={booking.guarantee}
                        viewerRole={user.role}
                        compact
                      />
                      <View style={styles.priceRow}>
                        {booking.guarantee.status === "pending" && canVerifyGuarantees ? (
                          <View style={styles.actionCue}>
                            <ShieldAlert size={14} color={colors.accentSoft} strokeWidth={1.9} />
                            <Text style={styles.actionCueText}>Verifikasi</Text>
                          </View>
                        ) : (
                          <Text style={styles.priceText}>
                            {formatIDR(booking.total_price)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </GlassCard>
                </Animated.View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.xxl,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 6,
  },
  greeting: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  roleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  maintBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  maintCount: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  offlineTitle: {
    color: colors.accentSoft,
    fontSize: 13.5,
    fontWeight: "600",
  },
  offlineSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  heroContent: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  heroTitle: {
    color: colors.textPrimary,
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  heroDesc: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  heroActions: {
    marginTop: 4,
  },
  dualRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  sectionBlock: {
    gap: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
  metricStrip: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  metricCell: {
    flex: 1,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
    gap: 4,
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: "700",
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: "center",
  },
  accentText: {
    color: colors.accentSoft,
  },
  dangerText: {
    color: colors.danger,
  },
  dividerV: {
    width: 1,
    height: 36,
    backgroundColor: colors.glassBorder,
  },
  dividerH: {
    height: 1,
    backgroundColor: colors.glassBorder,
  },
  listStack: {
    gap: spacing.md,
  },
  bookingTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  bookingCode: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  bookingItemName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 2,
  },
  bookingMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.md,
    flexWrap: "wrap",
  },
  metaInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  dueTag: {
    color: colors.accentSoft,
    fontSize: 12,
    fontWeight: "600",
  },
  bookingFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  priceRow: {
    alignItems: "flex-end",
  },
  priceText: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "700",
  },
  actionCue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  actionCueText: {
    color: colors.accentSoft,
    fontSize: 13,
    fontWeight: "600",
  },
});
