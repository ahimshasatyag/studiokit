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
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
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
  getGuaranteeTypeLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Booking, BookingStatus } from "@/types/database";

type AdminBookingFilter = "action_needed" | "all" | BookingStatus;

const FILTER_TABS: { id: AdminBookingFilter; label: string }[] = [
  { id: "action_needed", label: "Perlu Verifikasi" },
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

export default function AdminBookingsScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user, canVerifyGuarantees } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const payments = useStudioStore((s) => s.payments);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);
  const verifyGuarantee = useStudioStore((s) => s.verifyGuarantee);
  const verifyPayment = useStudioStore((s) => s.verifyPayment);

  const [filter, setFilter] = useState<AdminBookingFilter>("action_needed");
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterLabel =
    FILTER_TABS.find((t) => t.id === filter)?.label ?? "Semua";
  const hasActiveFilter = filter !== "all";
  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(22).stiffness(230).mass(0.85);

  // Quick verification dialog state
  const [dialogMode, setDialogMode] = useState<"approve" | "reject" | null>(null);
  const [targetBooking, setTargetBooking] = useState<Booking | null>(null);
  const [asInternalGuarantor, setAsInternalGuarantor] = useState(false);
  const [decisionNote, setDecisionNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const pendingPaymentByBooking = useMemo(() => {
    const map = new Map<string, (typeof payments)[number]>();
    for (const p of payments) {
      if (p.status === "pending" && !map.has(p.booking_id)) {
        map.set(p.booking_id, p);
      }
    }
    return map;
  }, [payments]);

  const actionNeededCount = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status !== "cancelled" &&
          (b.guarantee.status === "pending" || pendingPaymentByBooking.has(b.id))
      ).length,
    [bookings, pendingPaymentByBooking]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter === "action_needed") {
        const needsAction =
          b.status !== "cancelled" &&
          (b.guarantee.status === "pending" || pendingPaymentByBooking.has(b.id));
        if (!needsAction) return false;
      } else if (filter !== "all" && b.status !== filter) {
        return false;
      }

      if (!q) return true;
      const first = b.items[0];
      const eq = equipments.find((e) => e.id === first?.equipment_id);
      const unit = units.find((u) => u.id === first?.unit_id);
      return (
        b.booking_code.toLowerCase().includes(q) ||
        b.renter_name.toLowerCase().includes(q) ||
        (eq?.name.toLowerCase().includes(q) ?? false) ||
        (unit?.serial_number.toLowerCase().includes(q) ?? false)
      );
    });
  }, [bookings, equipments, units, filter, query, pendingPaymentByBooking]);

  if (showSkeleton || !user) return <ListScreenSkeleton />;

  if (!canVerifyGuarantees) {
    return (
      <View className="flex-1 bg-base justify-center px-5">
        <ErrorState
          preset="permission"
          title="Akses Booking Admin Terbatas"
          description="Meja verifikasi booking, jaminan, dan pembayaran hanya dapat diakses oleh Admin atau Owner."
          retryLabel="Kembali ke Beranda"
          onRetry={() => router.replace("/(tabs)")}
        />
      </View>
    );
  }

  const activeExposure = getAdminActiveExposure(user.id);
  const remainingLimit = Math.max(0, user.guarantee_limit - activeExposure);

  const openApproveDialog = (booking: Booking) => {
    haptics.light();
    setTargetBooking(booking);
    setDialogMode("approve");
    setAsInternalGuarantor(booking.guarantee.guarantee_type === "internal_admin");
    setDecisionNote("Dokumen dan kelayakan jaminan telah diverifikasi.");
  };

  const openRejectDialog = (booking: Booking) => {
    haptics.light();
    setTargetBooking(booking);
    setDialogMode("reject");
    setAsInternalGuarantor(false);
    setDecisionNote("");
  };

  const closeDialog = () => {
    setDialogMode(null);
    setTargetBooking(null);
    setDecisionNote("");
    setAsInternalGuarantor(false);
  };

  const handleConfirmGuarantee = async () => {
    if (!targetBooking || !dialogMode) return;
    if (dialogMode === "reject" && !decisionNote.trim()) {
      Alert.alert("Alasan Wajib Diisi", "Tulis alasan penolakan jaminan untuk jejak audit.");
      return;
    }

    setSubmitting(true);
    const res = await verifyGuarantee(
      targetBooking.id,
      dialogMode === "approve" ? "verified" : "rejected",
      decisionNote.trim() || undefined,
      dialogMode === "approve" ? asInternalGuarantor : false
    );
    setSubmitting(false);

    if (!res.ok) {
      haptics.error();
      Alert.alert("Verifikasi Ditolak Sistem", res.error ?? "Gagal memproses verifikasi.");
      return;
    }

    haptics.success();
    closeDialog();
  };

  const handleQuickVerifyPayment = (paymentId: string, bookingCode: string, amount: number) => {
    Alert.alert(
      "Verifikasi Pembayaran",
      `Konfirmasi pembayaran ${formatIDR(amount)} untuk ${bookingCode} sudah diterima?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Verifikasi",
          onPress: async () => {
            const res = await verifyPayment(paymentId, "verified");
            if (!res.ok) {
              haptics.error();
              Alert.alert("Gagal", res.error ?? "Gagal verifikasi pembayaran.");
            } else {
              haptics.success();
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Booking }) => {
    const first = item.items[0];
    const eq = equipments.find((e) => e.id === first?.equipment_id);
    const unit = units.find((u) => u.id === first?.unit_id);
    const pendingPay = pendingPaymentByBooking.get(item.id);
    const isSelfBooking = item.renter_id === user.id && user.role !== "owner";
    const needsGuaranteeCheck =
      item.guarantee.status === "pending" && item.status !== "cancelled";

    return (
      <GlassCard contentClassName="p-4 gap-3">
        {/* Header: Code, Equipment, Renter & Status */}
        <Pressable
          onPress={() => {
            haptics.light();
            router.push(`/booking/${item.id}`);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Detail booking ${item.booking_code}`}
          className="gap-2.5 active:opacity-80"
        >
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="text-surface/[0.62] text-[12px] font-semibold">
                {item.booking_code}
              </Text>
              <Text
                className="text-surface text-[15.5px] font-semibold mt-0.5"
                numberOfLines={1}
              >
                {eq?.name ?? "Unit Produksi"}
              </Text>
              <Text className="text-surface/[0.52] text-[12.5px] mt-0.5">
                {item.renter_name} · {unit?.serial_number ?? "-"}
              </Text>
            </View>
            <StatusBadge
              label={getBookingStatusLabel(item.status)}
              tone={getBookingTone(item.status)}
              showDot
            />
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5">
              <Calendar size={14} color={colors.textSecondary} strokeWidth={1.8} />
              <Text className="text-surface/[0.68] text-[12.5px]">
                {formatShortDate(item.start_at)} s.d. {formatShortDate(item.end_at)}
              </Text>
            </View>
            <Text className="text-surface text-[15px] font-bold">
              {formatIDR(item.total_price)}
            </Text>
          </View>
        </Pressable>

        {/* Guarantee & Payment Status Strip */}
        <View className="pt-2.5 border-t border-surface/[0.12] gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <GuaranteeBadge
              guarantee={item.guarantee}
              viewerRole={user.role}
              compact
            />
            {pendingPay ? (
              <StatusBadge
                label={`Bayar Pending ${formatIDR(pendingPay.amount)}`}
                tone="warning"
              />
            ) : null}
          </View>

          {/* PRD Section 4.4 Anti Self-Approval Guard */}
          {isSelfBooking && needsGuaranteeCheck ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-danger/[0.12] border border-danger/[0.3] px-3 py-2">
              <Lock size={14} color={colors.danger} strokeWidth={2} />
              <Text className="text-surface/[0.85] text-[12px] flex-1">
                Anti self-approval: transaksi atas nama Anda wajib diverifikasi Owner atau Admin lain.
              </Text>
            </View>
          ) : null}
        </View>

        {/* Admin Action Buttons (PRD Section 6 Step 3) */}
        <View className="flex-row items-center gap-2 pt-2 border-t border-surface/[0.1]">
          {needsGuaranteeCheck && !isSelfBooking ? (
            <>
              <Pressable
                onPress={() => openApproveDialog(item)}
                accessibilityRole="button"
                accessibilityLabel={`Verifikasi jaminan ${item.booking_code}`}
                className="flex-1 min-h-[40px] rounded-xl bg-accent flex-row items-center justify-center gap-1.5 active:opacity-80"
              >
                <Check size={15} color={colors.accentInk} strokeWidth={2.2} />
                <Text className="text-accentInk text-[12.5px] font-semibold">
                  Verifikasi
                </Text>
              </Pressable>

              <Pressable
                onPress={() => openRejectDialog(item)}
                accessibilityRole="button"
                accessibilityLabel={`Tolak jaminan ${item.booking_code}`}
                className="min-h-[40px] px-3.5 rounded-xl bg-danger/[0.14] border border-danger/[0.35] flex-row items-center justify-center gap-1 active:opacity-80"
              >
                <X size={15} color={colors.danger} strokeWidth={2.2} />
                <Text className="text-danger text-[12.5px] font-semibold">
                  Tolak
                </Text>
              </Pressable>
            </>
          ) : pendingPay ? (
            <Pressable
              onPress={() =>
                handleQuickVerifyPayment(
                  pendingPay.id,
                  item.booking_code,
                  pendingPay.amount
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Verifikasi pembayaran ${item.booking_code}`}
              className="flex-1 min-h-[40px] rounded-xl bg-accent/[0.18] border border-accentSoft/[0.45] flex-row items-center justify-center gap-1.5 active:opacity-80"
            >
              <Receipt size={14} color={colors.accentSoft} strokeWidth={2} />
              <Text className="text-accentSoft text-[12.5px] font-semibold">
                Verifikasi Bayar
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push(`/booking/${item.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Kelola booking ${item.booking_code}`}
              className="flex-1 min-h-[40px] rounded-xl bg-surface/[0.07] border border-surface/[0.14] flex-row items-center justify-center gap-1.5 active:opacity-75"
            >
              <Text className="text-surface text-[12.5px] font-semibold">
                Lihat Detail & QC
              </Text>
              <ChevronRight size={15} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          )}

          {needsGuaranteeCheck || pendingPay ? (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push(`/booking/${item.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Buka detail ${item.booking_code}`}
              className="w-10 min-h-[40px] rounded-xl bg-surface/[0.07] border border-surface/[0.14] items-center justify-center active:opacity-75"
            >
              <ChevronRight size={16} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Booking Admin"
        subtitle={`${actionNeededCount} menunggu verifikasi · ${bookings.length} total`}
        rightSlot={
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/booking/create");
            }}
            accessibilityRole="button"
            accessibilityLabel="Buat booking baru"
            className="w-11 h-11 rounded-[14px] bg-accent items-center justify-center active:opacity-80"
          >
            <Plus size={20} color={colors.accentInk} strokeWidth={2.2} />
          </Pressable>
        }
      />

      {/* Outside tap dismiss layer when filter dropdown is open */}
      {filterOpen ? (
        <Pressable
          onPress={() => setFilterOpen(false)}
          accessibilityLabel="Tutup menu filter booking"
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
              placeholder="Cari kode booking, penyewa, alat..."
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

          {/* Filter Icon Button */}
          <Animated.View layout={layoutTransition}>
            <Pressable
              onPress={() => {
                haptics.light();
                setFilterOpen((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: filterOpen }}
              accessibilityLabel={`Filter status booking, saat ini ${activeFilterLabel}`}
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
              ) : filter === "action_needed" && actionNeededCount > 0 ? (
                <View className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-accent items-center justify-center">
                  <Text className="text-accentInk text-[10px] font-bold">
                    {actionNeededCount}
                  </Text>
                </View>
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
            className="absolute right-5 top-[56px] w-[240px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
          >
            {FILTER_TABS.map((tab, idx) => {
              const active = filter === tab.id;
              const isLast = idx === FILTER_TABS.length - 1;
              const showCount =
                tab.id === "action_needed" && actionNeededCount > 0;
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
                  <View className="flex-row items-center gap-2 flex-1">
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
                    {showCount ? (
                      <View className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent items-center justify-center">
                        <Text className="text-accentInk text-[10.5px] font-bold">
                          {actionNeededCount}
                        </Text>
                      </View>
                    ) : null}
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

      {/* Booking Queue List */}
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
            preset="bookings"
            title={
              filter === "action_needed"
                ? "Semua antrean sudah diverifikasi"
                : "Belum ada booking di filter ini"
            }
            description={
              filter === "action_needed"
                ? "Tidak ada jaminan atau pembayaran pending saat ini."
                : "Ubah filter status atau buat booking baru untuk penyewa."
            }
            actionLabel={
              filter === "action_needed" ? "Lihat Semua Booking" : "Buat Booking Baru"
            }
            onAction={() => {
              if (filter === "action_needed") {
                setFilter("all");
              } else {
                router.push("/booking/create");
              }
            }}
          />
        }
      />

      {/* Quick Guarantee Verification / Rejection Dialog */}
      <GlassDialog
        visible={Boolean(targetBooking && dialogMode)}
        onClose={closeDialog}
        title={
          dialogMode === "approve"
            ? "Verifikasi Jaminan Booking"
            : "Tolak Jaminan Booking"
        }
        description={
          targetBooking
            ? `${targetBooking.booking_code} · ${targetBooking.renter_name} (${getGuaranteeTypeLabel(targetBooking.guarantee.guarantee_type)})`
            : undefined
        }
        footer={
          <>
            <GlassButton
              label="Batal"
              variant="ghost"
              compact
              onPress={closeDialog}
            />
            <GlassButton
              label={dialogMode === "approve" ? "Setujui Booking" : "Tolak Jaminan"}
              variant={dialogMode === "approve" ? "primary" : "danger"}
              compact
              loading={submitting}
              onPress={handleConfirmGuarantee}
            />
          </>
        }
      >
        <View className="gap-3">
          {dialogMode === "approve" && targetBooking ? (
            <Pressable
              onPress={() => {
                if (!user.can_guarantee) {
                  Alert.alert(
                    "Fitur Penjamin Nonaktif",
                    "Akun Anda belum diaktifkan oleh Owner sebagai penjamin internal."
                  );
                  return;
                }
                haptics.light();
                setAsInternalGuarantor((prev) => !prev);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: asInternalGuarantor }}
              className={[
                "rounded-xl border p-3 flex-row items-start gap-2.5",
                asInternalGuarantor
                  ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                  : "bg-surface/[0.05] border-surface/[0.12]",
              ].join(" ")}
            >
              <View className="mt-0.5">
                {asInternalGuarantor ? (
                  <ShieldCheck size={17} color={colors.accentSoft} strokeWidth={2} />
                ) : (
                  <ShieldAlert size={17} color={colors.textSecondary} strokeWidth={1.8} />
                )}
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-surface text-[13px] font-semibold">
                  Jamin sebagai Admin Internal
                </Text>
                <Text className="text-surface/[0.6] text-[11.5px]">
                  Nilai transaksi {formatIDR(targetBooking.total_price)} · Sisa plafon{" "}
                  {formatIDR(remainingLimit)}
                </Text>
              </View>
            </Pressable>
          ) : null}

          <GlassInput
            label={
              dialogMode === "approve"
                ? "Catatan Verifikasi (Opsional)"
                : "Alasan Penolakan (Wajib)"
            }
            value={decisionNote}
            onChangeText={setDecisionNote}
            placeholder={
              dialogMode === "approve"
                ? "Contoh: KTP & PO valid, siap check-out QC"
                : "Contoh: Foto dokumen buram atau data penjamin belum lengkap"
            }
            multiline
          />
        </View>
      </GlassDialog>
    </View>
  );
}
