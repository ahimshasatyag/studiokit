import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Calendar, Plus } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";
import type { Booking, BookingStatus } from "@/types/database";

const STATUS_FILTERS: { id: "all" | BookingStatus; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "pending", label: "Menunggu" },
  { id: "approved", label: "Disetujui" },
  { id: "active", label: "Aktif" },
  { id: "returned", label: "Kembali" },
  { id: "completed", label: "Selesai" },
];

function getBookingTone(status: BookingStatus): BadgeTone {
  switch (status) {
    case "active":
      return "accent";
    case "approved":
    case "completed":
      return "success";
    case "pending":
    case "returned":
      return "warning";
    case "cancelled":
      return "danger";
  }
}

export default function BookingsScreen() {
  const { user } = useAuth();
  const { onTabBarScroll } = useTabBarCollapse();
  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);

  const [filter, setFilter] = useState<"all" | BookingStatus>("all");

  const filtered = useMemo(() => {
    if (!user) return [];
    const roleScoped =
      user.role === "renter"
        ? bookings.filter((b) => b.renter_id === user.id)
        : bookings;
    if (filter === "all") return roleScoped;
    return roleScoped.filter((b) => b.status === filter);
  }, [bookings, filter, user]);

  if (!user) return null;

  const renderItem = ({ item }: { item: Booking }) => {
    const first = item.items[0];
    const eq = equipments.find((e) => e.id === first?.equipment_id);
    const unit = units.find((u) => u.id === first?.unit_id);

    return (
      <GlassCard
        onPress={() => router.push(`/booking/${item.id}`)}
        accessibilityLabel={`Detail booking ${item.booking_code}`}
      >
        <View style={styles.topRow}>
          <View style={styles.flex1}>
            <Text style={styles.code}>{item.booking_code}</Text>
            <Text style={styles.title} numberOfLines={1}>
              {eq?.name ?? "Unit Produksi"}
            </Text>
            <Text style={styles.sub}>
              {item.renter_name} · {unit?.serial_number ?? "-"}
            </Text>
          </View>
          <StatusBadge
            label={getBookingStatusLabel(item.status)}
            tone={getBookingTone(item.status)}
            showDot
          />
        </View>

        <View style={styles.dateRow}>
          <Calendar size={14} color={colors.textSecondary} strokeWidth={1.8} />
          <Text style={styles.dateText}>
            {formatShortDate(item.start_at)} s.d. {formatShortDate(item.end_at)}
          </Text>
        </View>

        <View style={styles.footerRow}>
          <GuaranteeBadge guarantee={item.guarantee} viewerRole={user.role} compact />
          <Text style={styles.totalText}>{formatIDR(item.total_price)}</Text>
        </View>
      </GlassCard>
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Daftar Sewa"
        subtitle={`${filtered.length} transaksi sesuai hak akses`}
        rightSlot={
          user.role !== "staff_qc" ? (
            <Pressable
              onPress={() => router.push("/booking/create")}
              accessibilityRole="button"
              accessibilityLabel="Buat pengajuan sewa baru"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Plus size={20} color={colors.accentInk} strokeWidth={2.2} />
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterWrap}
        contentContainerStyle={styles.filterContent}
      >
        {STATUS_FILTERS.map((tab) => {
          const active = filter === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(b) => b.id}
        renderItem={renderItem}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={
          <StateView
            mode="empty"
            title="Belum ada transaksi di status ini"
            description="Ajukan sewa baru dari katalog atau ubah filter status untuk melihat riwayat lainnya."
            actionLabel={user.role !== "staff_qc" ? "Ajukan Sewa Baru" : "Tampilkan Semua"}
            onAction={() => {
              if (user.role !== "staff_qc") {
                router.push("/booking/create");
              } else {
                setFilter("all");
              }
            }}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.78,
  },
  filterWrap: {
    flexGrow: 0,
    marginBottom: spacing.md,
  },
  filterContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextActive: {
    color: colors.accentSoft,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 120,
  },
  sep: {
    height: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  code: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 2,
  },
  sub: {
    color: colors.textMuted,
    fontSize: 12.5,
    marginTop: 2,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
  },
  dateText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  totalText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
});
