import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import Animated, {
  Easing,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Receipt,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
  getGuaranteeStatusLabel,
  getGuaranteeTypeLabel,
  getInitials,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Booking, BookingStatus } from "@/types/database";

type LedgerFilter = "all" | "pending" | "active" | "completed" | "internal_admin";

const LEDGER_FILTERS: { id: LedgerFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "active", label: "Aktif" },
  { id: "pending", label: "Menunggu" },
  { id: "completed", label: "Selesai" },
  { id: "internal_admin", label: "Penjamin Admin" },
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

export default function OwnerTransactionsScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user, isOwner } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const payments = useStudioStore((s) => s.payments);
  const inspections = useStudioStore((s) => s.inspections);
  const profiles = useStudioStore((s) => s.profiles);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LedgerFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterLabel =
    LEDGER_FILTERS.find((t) => t.id === filter)?.label ?? "Semua";
  const hasActiveFilter = filter !== "all";
  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.duration(220).easing(Easing.out(Easing.cubic));

  const profileNameMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p.full_name])),
    [profiles]
  );

  const summary = useMemo(() => {
    const validBookings = bookings.filter((b) => b.status !== "cancelled");
    const grossTotal = validBookings.reduce((sum, b) => sum + b.total_price, 0);
    const verifiedPaid = payments
      .filter((p) => p.status === "verified")
      .reduce((sum, p) => sum + p.amount, 0);
    const penaltyTotal = bookings.reduce((sum, b) => sum + b.penalty_total, 0);
    const uniqueRenters = new Set(bookings.map((b) => b.renter_id)).size;
    return { grossTotal, verifiedPaid, penaltyTotal, uniqueRenters };
  }, [bookings, payments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter === "internal_admin") {
        if (b.guarantee.guarantee_type !== "internal_admin") return false;
      } else if (filter !== "all" && b.status !== filter) {
        return false;
      }

      if (!q) return true;
      const firstEq = equipments.find((e) => e.id === b.items[0]?.equipment_id);
      return (
        b.renter_name.toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q) ||
        (firstEq?.name.toLowerCase().includes(q) ?? false) ||
        (b.guarantee.guarantor_name?.toLowerCase().includes(q) ?? false) ||
        (b.guarantee.verified_by_name?.toLowerCase().includes(q) ?? false) ||
        (b.guarantee.external_name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [bookings, equipments, filter, query]);

  if (showSkeleton) return <ListScreenSkeleton showKpi />;

  if (!user || !isOwner) {
    return (
      <View className="flex-1 bg-base">
        <ScreenHeader title="Transaksi Studio" centered />
        <View className="p-5">
          <ErrorState
            preset="permission"
            title="Khusus Owner"
            description="Riwayat audit lengkap transaksi dan daftar seluruh pelaku transaksi hanya tersedia untuk peran Owner."
            retryLabel="Kembali ke Beranda"
            onRetry={() => router.replace("/(tabs)")}
          />
        </View>
      </View>
    );
  }

  const renderTransactionCard = ({ item: b }: { item: Booking }) => {
    const firstItem = b.items[0];
    const eq = equipments.find((e) => e.id === firstItem?.equipment_id);
    const unit = units.find((u) => u.id === firstItem?.unit_id);
    const bookingPayments = payments.filter((p) => p.booking_id === b.id);
    const latestPayment = bookingPayments[0];
    const paymentVerifier = latestPayment?.verified_by
      ? profileNameMap.get(latestPayment.verified_by) ?? "Admin"
      : null;

    const itemInspections = inspections.filter(
      (i) => i.booking_item_id === firstItem?.id
    );
    const latestQc = itemInspections[0];

    const guarantorActor =
      b.guarantee.guarantee_type === "internal_admin"
        ? b.guarantee.guarantor_name ?? "Menunggu Admin"
        : b.guarantee.guarantee_type === "external_person"
          ? b.guarantee.external_name ?? "-"
          : b.guarantee.verified_by_name ?? "Belum diverifikasi";

    return (
      <GlassCard
        onPress={() => router.push(`/booking/${b.id}`)}
        contentClassName="p-4 gap-3"
        accessibilityLabel={`Detail transaksi ${b.booking_code} oleh ${b.renter_name}`}
      >
        {/* Top Row: Renter Identity + Booking Status */}
        <View className="flex-row items-center gap-3">
          <View className="w-11 h-11 rounded-full bg-accent/[0.16] border border-accentSoft/[0.38] items-center justify-center shrink-0">
            <Text className="text-accentSoft text-[14px] font-bold">
              {getInitials(b.renter_name)}
            </Text>
          </View>
          <View className="flex-1 gap-0.5">
            <Text
              className="text-surface text-[15.5px] font-bold"
              numberOfLines={1}
            >
              {b.renter_name}
            </Text>
            <Text className="text-surface/[0.58] text-[12px]" numberOfLines={1}>
              {b.booking_code} · {eq?.name ?? "Unit"} ({unit?.serial_number ?? "-"})
            </Text>
          </View>
          <StatusBadge
            label={getBookingStatusLabel(b.status)}
            tone={getBookingTone(b.status)}
            showDot
          />
        </View>

        {/* Rental Dates & Financial Amount */}
        <View className="flex-row items-center justify-between bg-black/35 border border-surface/[0.09] rounded-xl px-3 py-2.5">
          <View className="flex-row items-center gap-1.5">
            <Calendar size={13} color={colors.textSecondary} strokeWidth={1.85} />
            <Text className="text-surface/[0.72] text-[12px]">
              {formatShortDate(b.start_at)} s.d. {formatShortDate(b.end_at)}
            </Text>
          </View>
          <Text className="text-accentSoft text-[14.5px] font-bold">
            {formatIDR(b.total_price)}
          </Text>
        </View>

        {/* Actor Audit Trail: Who handled Guarantee, Payment & QC */}
        <View className="gap-2 pt-1">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5 flex-1">
              <ShieldCheck size={14} color={colors.accentSoft} strokeWidth={1.9} />
              <Text
                className="text-surface/[0.68] text-[12.5px] flex-1"
                numberOfLines={1}
              >
                {getGuaranteeTypeLabel(b.guarantee.guarantee_type)}:{" "}
                <Text className="text-surface font-semibold">
                  {guarantorActor}
                </Text>
              </Text>
            </View>
            <Text className="text-surface/[0.55] text-[11.5px] font-medium">
              {getGuaranteeStatusLabel(b.guarantee.status)}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5 flex-1">
              <Receipt size={14} color={colors.textSecondary} strokeWidth={1.85} />
              <Text
                className="text-surface/[0.68] text-[12.5px] flex-1"
                numberOfLines={1}
              >
                Bayar:{" "}
                <Text className="text-surface font-semibold">
                  {latestPayment
                    ? `${formatIDR(latestPayment.amount)} (${latestPayment.method})`
                    : "Belum ada bukti"}
                </Text>
              </Text>
            </View>
            {paymentVerifier ? (
              <Text className="text-success text-[11.5px] font-medium">
                Cek: {paymentVerifier.split(" ")[0]}
              </Text>
            ) : null}
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5 flex-1">
              <ClipboardCheck
                size={14}
                color={colors.textSecondary}
                strokeWidth={1.85}
              />
              <Text
                className="text-surface/[0.68] text-[12.5px] flex-1"
                numberOfLines={1}
              >
                Staff QC:{" "}
                <Text className="text-surface font-semibold">
                  {latestQc
                    ? `${latestQc.inspector_name} (${
                        latestQc.type === "checkout" ? "Check-out" : "Check-in"
                      })`
                    : "Belum inspeksi"}
                </Text>
              </Text>
            </View>
            <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
          </View>
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Transaksi Studio"
        subtitle={`${bookings.length} transaksi · ${summary.uniqueRenters} penyewa tercatat`}
      />

      {/* Compact Financial Ledger Strip */}
      <View className="px-5 pb-3">
        <View className="flex-row bg-surface/[0.07] border border-surface/[0.14] rounded-2xl py-3">
          <View className="flex-1 items-center px-2 gap-0.5">
            <Text className="text-surface/[0.58] text-[11px]">
              Total Transaksi
            </Text>
            <Text
              className="text-surface text-[14.5px] font-bold"
              numberOfLines={1}
            >
              {formatIDR(summary.grossTotal)}
            </Text>
          </View>
          <View className="w-[1px] bg-surface/[0.12]" />
          <View className="flex-1 items-center px-2 gap-0.5">
            <Text className="text-surface/[0.58] text-[11px]">
              Terbayar Sah
            </Text>
            <Text
              className="text-success text-[14.5px] font-bold"
              numberOfLines={1}
            >
              {formatIDR(summary.verifiedPaid)}
            </Text>
          </View>
          <View className="w-[1px] bg-surface/[0.12]" />
          <View className="flex-1 items-center px-2 gap-0.5">
            <Text className="text-surface/[0.58] text-[11px]">Denda</Text>
            <Text
              className={`text-[14.5px] font-bold ${
                summary.penaltyTotal > 0 ? "text-danger" : "text-surface"
              }`}
              numberOfLines={1}
            >
              {formatIDR(summary.penaltyTotal)}
            </Text>
          </View>
        </View>
      </View>

      {/* Outside tap dismiss layer when filter dropdown is open */}
      {filterOpen ? (
        <Pressable
          onPress={() => setFilterOpen(false)}
          accessibilityLabel="Tutup menu filter transaksi"
          style={StyleSheet.absoluteFill}
          className="z-10"
        />
      ) : null}

      {/* Search Bar + Filter Icon Button & Floating Dropdown */}
      <View className="px-5 mb-3 z-20">
        <Animated.View
          layout={layoutTransition}
          className="flex-row items-center gap-2"
        >
          <Animated.View
            layout={layoutTransition}
            className="flex-1 h-12 rounded-2xl bg-surface/[0.07] border border-surface/[0.14] flex-row items-center px-3.5 gap-2"
          >
            <Search size={17} color={colors.textSecondary} strokeWidth={1.85} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari nama penyewa, penjamin, alat, kode..."
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accentSoft}
              cursorColor={colors.accentSoft}
              onFocus={() => setFilterOpen(false)}
              className="flex-1 text-surface text-[14px]"
            />
            {query ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian transaksi"
                className="w-7 h-7 items-center justify-center"
              >
                <X size={15} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            ) : null}
          </Animated.View>

          {/* Filter Icon Button */}
          <Animated.View layout={layoutTransition}>
            <Pressable
              onPress={() => {
                haptics.light();
                setFilterOpen((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: filterOpen }}
              accessibilityLabel={`Filter transaksi, saat ini ${activeFilterLabel}`}
              className={[
                "h-12 rounded-2xl border flex-row items-center justify-center active:opacity-80",
                filterOpen || hasActiveFilter
                  ? "bg-accent/[0.2] border-accentSoft/[0.52]"
                  : "bg-surface/[0.07] border-surface/[0.14]",
                filterOpen ? "px-3.5 gap-1.5" : "w-12",
              ].join(" ")}
            >
              <SlidersHorizontal
                size={18}
                color={
                  filterOpen || hasActiveFilter
                    ? colors.accentSoft
                    : colors.textPrimary
                }
                strokeWidth={2}
              />
              {filterOpen ? (
                <>
                  <Text
                    className="text-surface text-[13px] font-semibold"
                    numberOfLines={1}
                  >
                    {activeFilterLabel}
                  </Text>
                  <ChevronDown
                    size={15}
                    color={colors.accentSoft}
                    strokeWidth={2.2}
                    style={{ transform: [{ rotate: "180deg" }] }}
                  />
                </>
              ) : hasActiveFilter ? (
                <View className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-accentSoft" />
              ) : null}
            </Pressable>
          </Animated.View>
        </Animated.View>

        {/* Flat Floating Dropdown (no shadow) */}
        {filterOpen ? (
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(170)}
            exiting={reducedMotion ? undefined : FadeOutUp.duration(120)}
            className="absolute right-5 top-[56px] w-[228px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
          >
            {LEDGER_FILTERS.map((tab, idx) => {
              const active = filter === tab.id;
              const isLast = idx === LEDGER_FILTERS.length - 1;
              const count =
                tab.id === "all"
                  ? bookings.length
                  : tab.id === "internal_admin"
                    ? bookings.filter(
                        (b) => b.guarantee.guarantee_type === "internal_admin"
                      ).length
                    : bookings.filter((b) => b.status === tab.id).length;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    haptics.light();
                    setFilter(tab.id);
                    setFilterOpen(false);
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: active }}
                  className={[
                    "min-h-[44px] flex-row items-center justify-between px-4 py-2.5 active:bg-surface/[0.08]",
                    active ? "bg-accent/[0.16]" : "",
                    !isLast ? "border-b border-surface/[0.08]" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <View className="flex-row items-center gap-1.5 flex-1">
                    <Text
                      className={
                        active
                          ? "text-accentSoft text-[13.5px] font-semibold"
                          : "text-surface text-[13.5px] font-medium"
                      }
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                    <Text className="text-surface/[0.45] text-[12px]">
                      ({count})
                    </Text>
                  </View>
                  {active ? (
                    <Check
                      size={15}
                      color={colors.accentSoft}
                      strokeWidth={2.2}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(b) => b.id}
        renderItem={renderTransactionCard}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 124 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListEmptyComponent={
          <EmptyState
            preset={query ? "search" : "bookings"}
            title="Transaksi tidak ditemukan"
            description="Ubah kata kunci pencarian atau pilih filter lain untuk melihat daftar transaksi studio."
            actionLabel="Reset Filter"
            onAction={() => {
              setQuery("");
              setFilter("all");
            }}
          />
        }
      />
    </View>
  );
}
