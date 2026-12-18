import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import Animated, {
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  CloudOff,
  Lock,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { formatShortDate } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Booking, OverallCondition } from "@/types/database";

type QcQueueFilter = "all" | "ready_checkout" | "locked" | "checkin" | "done";

const QUEUE_FILTERS: { id: QcQueueFilter; label: string }[] = [
  { id: "all", label: "Semua Antrean" },
  { id: "ready_checkout", label: "Siap Check-out" },
  { id: "checkin", label: "Perlu Check-in" },
  { id: "locked", label: "Terkunci Jaminan" },
  { id: "done", label: "Selesai QC" },
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getConditionMeta(condition?: OverallCondition): {
  label: string;
  tone: BadgeTone;
} {
  switch (condition) {
    case "good":
      return { label: "Kondisi Baik", tone: "success" };
    case "minor_issue":
      return { label: "Catatan Minor", tone: "warning" };
    case "damaged":
      return { label: "Rusak / Servis", tone: "danger" };
    default:
      return { label: "Selesai QC", tone: "neutral" };
  }
}

/**
 * Halaman Antrean QC khusus Staff QC (PRD Section 1.3, 2.1, 4.4, 4.5, & 6):
 * - Gatekeeping Check-out: terkunci hingga guarantee.status === "verified".
 * - Check-in: prioritas jatuh tempo / terlambat + akses perbandingan foto before-after.
 * - Privasi ketat: menyembunyikan harga sewa, deposit, bukti transfer, dan foto KTP/dokumen jaminan.
 */
export default function QcQueueScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user, isStaff } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { pendingCount, simulatedOffline, syncOfflineQueue } = useOfflineQueue();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const inspections = useStudioStore((s) => s.inspections);

  const [filter, setFilter] = useState<QcQueueFilter>("all");
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const today = getTodayIso();

  const activeFilterLabel =
    QUEUE_FILTERS.find((f) => f.id === filter)?.label ?? "Semua Antrean";
  const hasActiveFilter = filter !== "all";
  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(22).stiffness(230).mass(0.85);

  const counts = useMemo(() => {
    let readyCheckout = 0;
    let locked = 0;
    let checkin = 0;
    let done = 0;

    for (const b of bookings) {
      if (b.status === "cancelled") continue;
      if (b.status === "approved" || b.status === "pending") {
        if (b.guarantee.status === "verified") {
          readyCheckout += 1;
        } else {
          locked += 1;
        }
      } else if (b.status === "active") {
        checkin += 1;
      } else if (b.status === "returned" || b.status === "completed") {
        done += 1;
      }
    }

    return { readyCheckout, locked, checkin, done };
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = bookings.filter((b) => {
      if (b.status === "cancelled") return false;

      const isPreCheckout = b.status === "approved" || b.status === "pending";
      const isReadyCheckout = isPreCheckout && b.guarantee.status === "verified";
      const isLocked = isPreCheckout && b.guarantee.status !== "verified";
      const isCheckin = b.status === "active";
      const isDone = b.status === "returned" || b.status === "completed";

      if (filter === "ready_checkout" && !isReadyCheckout) return false;
      if (filter === "locked" && !isLocked) return false;
      if (filter === "checkin" && !isCheckin) return false;
      if (filter === "done" && !isDone) return false;

      if (!q) return true;
      const first = b.items[0];
      const eq = equipments.find((e) => e.id === first?.equipment_id);
      const unit = units.find((u) => u.id === first?.unit_id);
      return (
        b.booking_code.toLowerCase().includes(q) ||
        b.renter_name.toLowerCase().includes(q) ||
        (eq?.name.toLowerCase().includes(q) ?? false) ||
        (unit?.serial_number.toLowerCase().includes(q) ?? false) ||
        (unit?.qr_code.toLowerCase().includes(q) ?? false)
      );
    });

    // Prioritize: Ready Check-out & Overdue Check-in first, then Locked, then Done
    const priority = (b: Booking): number => {
      if (b.status === "active" && b.end_at.slice(0, 10) <= today) return 0;
      if (
        (b.status === "approved" || b.status === "pending") &&
        b.guarantee.status === "verified"
      ) {
        return 1;
      }
      if (b.status === "active") return 2;
      if (b.status === "approved" || b.status === "pending") return 3;
      return 4;
    };

    return list.sort((a, b) => {
      const diff = priority(a) - priority(b);
      if (diff !== 0) return diff;
      return a.end_at > b.end_at ? 1 : -1;
    });
  }, [bookings, equipments, units, filter, query, today]);

  if (showSkeleton || !user) return <ListScreenSkeleton showKpi />;

  if (!isStaff) {
    return (
      <View className="flex-1 bg-base justify-center px-5">
        <ErrorState
          preset="permission"
          title="Akses Antrean QC Terbatas"
          description="Halaman antrean inspeksi check-out dan check-in hanya tersedia untuk Staff QC, Admin, dan Owner."
          retryLabel="Kembali ke Beranda"
          onRetry={() => router.replace("/(tabs)")}
        />
      </View>
    );
  }

  const handleSyncOffline = async () => {
    if (syncing) return;
    haptics.light();
    setSyncing(true);
    const res = await syncOfflineQueue();
    setSyncing(false);
    if (!res.ok) {
      haptics.error();
      Alert.alert("Sinkronisasi Tertunda", res.error ?? "Periksa koneksi jaringan Anda.");
    } else {
      haptics.success();
      Alert.alert(
        "Sinkronisasi Selesai",
        `${res.data?.synced ?? 0} laporan QC berhasil dikirim ke server.`
      );
    }
  };

  const getCountForFilter = (id: QcQueueFilter): number => {
    switch (id) {
      case "ready_checkout":
        return counts.readyCheckout;
      case "checkin":
        return counts.checkin;
      case "locked":
        return counts.locked;
      case "done":
        return counts.done;
      case "all":
      default:
        return counts.readyCheckout + counts.checkin + counts.locked + counts.done;
    }
  };

  const renderItem = ({ item }: { item: Booking }) => {
    const first = item.items[0];
    const eq = equipments.find((e) => e.id === first?.equipment_id);
    const unit = units.find((u) => u.id === first?.unit_id);
    const kitCount = eq?.kit_templates.length ?? 0;
    const criticalKitCount =
      eq?.kit_templates.filter((k) => k.is_critical).length ?? 0;

    const isPreCheckout = item.status === "approved" || item.status === "pending";
    const isVerified = item.guarantee.status === "verified";
    const isCheckin = item.status === "active";
    const isDone = item.status === "returned" || item.status === "completed";

    const isOverdue = isCheckin && item.end_at.slice(0, 10) < today;
    const isDueToday = isCheckin && item.end_at.slice(0, 10) === today;

    const latestInspection = first
      ? inspections
          .filter((ins) => ins.booking_item_id === first.id)
          .sort((a, b) => (a.captured_at_device < b.captured_at_device ? 1 : -1))[0]
      : undefined;

    const statusBadge = isPreCheckout
      ? {
          label: isVerified ? "Jaminan Verified" : "Terkunci",
          tone: (isVerified ? "success" : "warning") as BadgeTone,
        }
      : isCheckin
        ? {
            label: isOverdue
              ? "Terlambat"
              : isDueToday
                ? "Kembali Hari Ini"
                : "Sedang Disewa",
            tone: (isOverdue
              ? "danger"
              : isDueToday
                ? "warning"
                : "accent") as BadgeTone,
          }
        : getConditionMeta(latestInspection?.overall_condition);

    return (
      <GlassCard contentClassName="p-4 gap-3">
        {/* Top Row: QR / Serial + Equipment Name + Status */}
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 gap-0.5">
            <View className="flex-row items-center gap-1.5">
              <QrCode size={13} color={colors.accentSoft} strokeWidth={2} />
              <Text
                className="text-accentSoft text-[12px] font-semibold"
                numberOfLines={1}
              >
                {unit?.qr_code ?? "-"} · {unit?.serial_number ?? "-"}
              </Text>
            </View>
            <Text
              className="text-surface text-[15.5px] font-semibold mt-0.5"
              numberOfLines={1}
            >
              {eq?.name ?? "Unit Produksi"}
            </Text>
            <Text className="text-surface/[0.58] text-[12.5px]">
              {item.booking_code} · {item.renter_name}
            </Text>
          </View>

          <StatusBadge
            label={statusBadge.label}
            tone={statusBadge.tone}
            showDot
          />
        </View>

        {/* Metadata Strip: Schedule & Kit Count (No Pricing / No Sensitive KTP Data) */}
        <View className="flex-row items-center justify-between gap-2 pt-2 border-t border-surface/[0.1]">
          <View className="flex-row items-center gap-1.5">
            <Calendar size={13} color={colors.textSecondary} strokeWidth={1.8} />
            <Text className="text-surface/[0.66] text-[12px]">
              {formatShortDate(item.start_at)} s.d. {formatShortDate(item.end_at)}
            </Text>
          </View>
          <Text className="text-surface/[0.54] text-[12px] font-medium">
            {kitCount} item kit ({criticalKitCount} kritis)
          </Text>
        </View>

        {/* Action Area per PRD Flow (Check-out Gatekeeping / Check-in / Completed) */}
        {isPreCheckout ? (
          isVerified && first ? (
            <View className="flex-row items-center gap-2 pt-1">
              <View className="flex-1">
                <GlassButton
                  label="Mulai Check-out QC"
                  compact
                  onPress={() => router.push(`/qc/${first.id}?type=checkout`)}
                  icon={
                    <ClipboardCheck
                      size={16}
                      color={colors.accentInk}
                      strokeWidth={2}
                    />
                  }
                  fullWidth
                />
              </View>
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push("/(tabs)/scan");
                }}
                accessibilityRole="button"
                accessibilityLabel={`Scan QR untuk ${item.booking_code}`}
                className="w-11 h-11 rounded-[14px] bg-surface/[0.08] border border-surface/[0.16] items-center justify-center active:opacity-75"
              >
                <QrCode size={18} color={colors.textPrimary} strokeWidth={1.9} />
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center gap-2 rounded-xl bg-accentSoft/[0.1] border border-accentSoft/[0.28] px-3 py-2.5">
              <Lock size={14} color={colors.accentSoft} strokeWidth={2} />
              <Text className="text-accentSoft text-[12px] flex-1 leading-4">
                Check-out terkunci hingga status jaminan menjadi Verified oleh Admin/Owner.
              </Text>
            </View>
          )
        ) : isCheckin && first ? (
          <View className="flex-row items-center gap-2 pt-1">
            <View className="flex-1">
              <GlassButton
                label="Mulai Check-in & Cek Kondisi"
                variant={isOverdue || isDueToday ? "primary" : "accent"}
                compact
                onPress={() => router.push(`/qc/${first.id}?type=checkin`)}
                icon={
                  <ShieldCheck
                    size={16}
                    color={
                      isOverdue || isDueToday
                        ? colors.accentInk
                        : colors.accentSoft
                    }
                    strokeWidth={2}
                  />
                }
                fullWidth
              />
            </View>
            <Pressable
              onPress={() => {
                haptics.light();
                router.push(`/booking/${item.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Lihat foto check-out ${item.booking_code}`}
              className="w-11 h-11 rounded-[14px] bg-surface/[0.08] border border-surface/[0.16] items-center justify-center active:opacity-75"
            >
              <ChevronRight size={17} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          </View>
        ) : isDone ? (
          <Pressable
            onPress={() => {
              haptics.light();
              router.push(`/booking/${item.id}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Lihat hasil QC ${item.booking_code}`}
            className="min-h-[40px] rounded-xl bg-surface/[0.07] border border-surface/[0.14] px-3.5 flex-row items-center justify-between active:opacity-75"
          >
            <View className="flex-row items-center gap-2">
              <CheckCircle2 size={15} color={colors.success} strokeWidth={2} />
              <Text className="text-surface text-[12.5px] font-semibold">
                Lihat Bukti Foto Before-After
              </Text>
            </View>
            <ChevronRight size={15} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>
        ) : null}
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Antrean QC"
        subtitle={`${counts.readyCheckout} siap check-out · ${counts.checkin} perlu check-in`}
        rightSlot={
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/scan");
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka pemindai QR unit"
            className="w-11 h-11 rounded-[14px] bg-accent items-center justify-center active:opacity-80"
          >
            <QrCode size={19} color={colors.accentInk} strokeWidth={2.1} />
          </Pressable>
        }
      />

      {/* Offline Queue Sync Banner (PRD Section 2.1) */}
      {pendingCount > 0 || simulatedOffline ? (
        <View className="px-5 mb-3">
          <View className="rounded-2xl bg-accentSoft/[0.1] border border-accentSoft/[0.3] px-3.5 py-2.5 flex-row items-center justify-between gap-2.5">
            <View className="flex-row items-center gap-2 flex-1">
              <CloudOff size={16} color={colors.accentSoft} strokeWidth={2} />
              <Text className="text-surface text-[12.5px] flex-1">
                {simulatedOffline
                  ? `Mode offline aktif (${pendingCount} laporan antre lokal)`
                  : `${pendingCount} laporan QC menunggu sinkronisasi`}
              </Text>
            </View>
            {pendingCount > 0 && !simulatedOffline ? (
              <Pressable
                onPress={handleSyncOffline}
                disabled={syncing}
                accessibilityRole="button"
                accessibilityLabel="Sinkronkan antrean QC lokal sekarang"
                className="min-h-[34px] px-3 rounded-xl bg-accent flex-row items-center gap-1.5 active:opacity-80"
              >
                <RefreshCw size={13} color={colors.accentInk} strokeWidth={2.2} />
                <Text className="text-accentInk text-[12px] font-semibold">
                  {syncing ? "Sync..." : "Sinkron"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Compact QC Queue KPI Strip */}
      <View className="flex-row gap-2 px-5 mb-3">
        {[
          { label: "Check-out", value: counts.readyCheckout, tone: "text-success" },
          { label: "Check-in", value: counts.checkin, tone: "text-accentSoft" },
          { label: "Terkunci", value: counts.locked, tone: "text-warning" },
          { label: "Selesai", value: counts.done, tone: "text-surface" },
        ].map((stat) => (
          <View
            key={stat.label}
            className="flex-1 rounded-2xl bg-surface/[0.06] border border-surface/[0.12] px-2 py-2 items-center"
          >
            <Text className={`text-[16px] font-bold ${stat.tone}`}>
              {stat.value}
            </Text>
            <Text className="text-surface/[0.55] text-[11px]">{stat.label}</Text>
          </View>
        ))}
      </View>

      {/* Outside tap dismiss layer when filter dropdown is open */}
      {filterOpen ? (
        <Pressable
          onPress={() => setFilterOpen(false)}
          accessibilityLabel="Tutup menu filter antrean QC"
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
            <Search size={17} color={colors.textSecondary} strokeWidth={2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari QR, nomor seri, alat, penyewa..."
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
                accessibilityLabel="Hapus pencarian"
                className="w-7 h-7 items-center justify-center"
              >
                <X size={15} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            ) : null}
          </Animated.View>

          <Animated.View layout={layoutTransition}>
            <Pressable
              onPress={() => {
                haptics.light();
                setFilterOpen((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: filterOpen }}
              accessibilityLabel={`Filter antrean QC, saat ini ${activeFilterLabel}`}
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
            className="absolute right-5 top-[56px] w-[244px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
          >
            {QUEUE_FILTERS.map((tab, idx) => {
              const active = filter === tab.id;
              const isLast = idx === QUEUE_FILTERS.length - 1;
              const count = getCountForFilter(tab.id);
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

      {/* QC Queue List */}
      <FlatList
        data={filtered}
        keyExtractor={(b) => b.id}
        renderItem={renderItem}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListEmptyComponent={
          <EmptyState
            preset="equipment"
            title="Tidak ada antrean QC"
            description="Ubah filter antrean atau pindai QR unit secara langsung untuk memulai inspeksi."
            actionLabel={hasActiveFilter ? "Tampilkan Semua" : "Scan QR Unit"}
            onAction={() => {
              if (hasActiveFilter) {
                setFilter("all");
                setQuery("");
              } else {
                router.push("/(tabs)/scan");
              }
            }}
          />
        }
      />
    </View>
  );
}
