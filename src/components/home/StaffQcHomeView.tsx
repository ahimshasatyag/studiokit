import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ClipboardCheck,
  CloudOff,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useNotifications } from "@/hooks/useNotifications";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useTabSkeleton } from "@/hooks/useTabSkeleton";
import { useStudioStore } from "@/store/useStudioStore";
import { formatShortDate } from "@/lib/format";
import { Bell } from "@/components/animate-ui/icons/bell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TabPanelSkeleton } from "@/components/ui/ScreenSkeletons";

type QcQueueTab = "checkout" | "checkin";

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Staff QC Field Workbench (PRD Section 1.3 & 4):
 * - Focused on QR scanning, check-out gatekeeping (locked until guarantee is verified),
 *   check-in damage inspection, and offline queue status.
 * - Strictly hides payment amounts and sensitive KTP/guarantee document details.
 */
export function StaffQcHomeView() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { user, isDemoMode } = useAuth();
  const { pendingCount, simulatedOffline } = useOfflineQueue();
  const { unreadCount } = useNotifications();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);

  const [queueTab, setQueueTab] = useState<QcQueueTab>("checkout");
  const tabSwitching = useTabSkeleton(queueTab, 220);
  const [bellRingCount, setBellRingCount] = useState(0);
  const today = getTodayIso();

  const checkoutQueue = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === "approved" || b.status === "pending"
      ),
    [bookings]
  );

  const checkinQueue = useMemo(
    () =>
      bookings
        .filter((b) => b.status === "active")
        .sort((a, b) => (a.end_at > b.end_at ? 1 : -1)),
    [bookings]
  );

  const dueTodayCount = useMemo(
    () => checkinQueue.filter((b) => b.end_at.slice(0, 10) <= today).length,
    [checkinQueue, today]
  );

  if (!user) return null;

  const getItemMeta = (equipmentId?: string, unitId?: string) => {
    const eq = equipments.find((e) => e.id === equipmentId);
    const unit = units.find((u) => u.id === unitId);
    return {
      eqName: eq?.name ?? "Alat Produksi",
      kitCount: eq?.kit_templates.length ?? 0,
      serial: unit?.serial_number ?? "-",
      qr: unit?.qr_code ?? "-",
    };
  };

  return (
    <ScrollView
      className="flex-1 bg-base"
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: Math.max(insets.top, 16) + 12,
        paddingBottom: 124,
        gap: 20,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Staff QC Header */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-surface text-[24px] font-bold tracking-[-0.4px]">
            {user.full_name}
          </Text>
          <View className="flex-row items-center gap-2">
            <StatusBadge label="Staff QC" tone="accent" />
            {isDemoMode ? <StatusBadge label="Demo Lokal" tone="neutral" /> : null}
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/profile");
            }}
            accessibilityRole="button"
            accessibilityLabel="Status antrean offline QC"
            className="h-11 px-3 rounded-full bg-surface/[0.08] border border-surface/[0.16] flex-row items-center gap-1.5 active:opacity-75"
          >
            <CloudOff
              size={15}
              color={
                pendingCount > 0 || simulatedOffline
                  ? colors.accentSoft
                  : colors.success
              }
              strokeWidth={1.9}
            />
            <Text className="text-surface text-[12px] font-semibold">
              {simulatedOffline
                ? "Offline"
                : pendingCount > 0
                  ? `${pendingCount} Antre`
                  : "Sinkron"}
            </Text>
          </Pressable>

          <Pressable
            onPressIn={() => setBellRingCount((c) => c + 1)}
            onPress={() => {
              haptics.light();
              router.push("/notifications" as never);
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka notifikasi QC"
            className="w-11 h-11 rounded-full bg-surface/[0.08] border border-surface/[0.16] items-center justify-center active:opacity-75"
          >
            <Bell
              size={19}
              color={colors.textPrimary}
              strokeWidth={1.9}
              animateOnHover
              animate={unreadCount > 0}
              triggerKey={bellRingCount}
            />
            {unreadCount > 0 ? (
              <View className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-accent items-center justify-center">
                <Text className="text-accentInk text-[10px] font-bold">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Primary Field QR Scan Hero */}
      <GlassCard variant="glass" radiusSize="xl" contentClassName="p-5 gap-4">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1 gap-1">
            <Text className="text-surface text-[20px] font-bold tracking-[-0.3px]">
              Serah-Terima & Inspeksi QC
            </Text>
            <Text className="text-surface/[0.66] text-[13.5px] leading-5">
              Pindai label QR unit untuk membuka checklist kelengkapan dan foto kondisi.
            </Text>
          </View>
        </View>

        <View className="flex-row bg-black/35 border border-surface/[0.12] rounded-2xl py-3">
          <View className="flex-1 items-center gap-0.5">
            <Text className="text-surface text-[20px] font-bold">
              {checkoutQueue.filter((b) => b.guarantee.status === "verified").length}
            </Text>
            <Text className="text-surface/[0.62] text-[11.5px]">
              Siap Check-out
            </Text>
          </View>
          <View className="w-[1px] bg-surface/[0.12]" />
          <View className="flex-1 items-center gap-0.5">
            <Text
              className={`text-[20px] font-bold ${
                dueTodayCount > 0 ? "text-accentSoft" : "text-surface"
              }`}
            >
              {dueTodayCount}
            </Text>
            <Text className="text-surface/[0.62] text-[11.5px]">
              Kembali Hari Ini
            </Text>
          </View>
          <View className="w-[1px] bg-surface/[0.12]" />
          <View className="flex-1 items-center gap-0.5">
            <Text
              className={`text-[20px] font-bold ${
                pendingCount > 0 ? "text-accentSoft" : "text-success"
              }`}
            >
              {pendingCount}
            </Text>
            <Text className="text-surface/[0.62] text-[11.5px]">
              Antrean Lokal
            </Text>
          </View>
        </View>

        <GlassButton
          label="Mulai Scan QR Unit"
          onPress={() => router.push("/(tabs)/scan")}
          icon={<QrCode size={18} color={colors.accentInk} strokeWidth={2.1} />}
          fullWidth
        />
      </GlassCard>

      {/* Segmented Field Queue: Check-out vs Check-in */}
      <View className="gap-3">
        <View
          accessibilityRole="tablist"
          className="flex-row bg-surface/[0.06] border border-surface/[0.12] rounded-2xl p-1 gap-1"
        >
          {[
            { id: "checkout" as const, label: `Check-out (${checkoutQueue.length})` },
            { id: "checkin" as const, label: `Check-in (${checkinQueue.length})` },
          ].map((tab) => {
            const active = queueTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  haptics.light();
                  setQueueTab(tab.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                className={[
                  "flex-1 min-h-[42px] rounded-xl items-center justify-center px-2 active:opacity-80",
                  active ? "bg-surface/[0.14] border border-surface/[0.18]" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <Text
                  className={
                    active
                      ? "text-surface text-[13px] font-semibold"
                      : "text-surface/[0.62] text-[13px] font-medium"
                  }
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tabSwitching ? (
          <TabPanelSkeleton variant="list" count={2} />
        ) : queueTab === "checkout" ? (
          checkoutQueue.length === 0 ? (
            <EmptyState
              preset="equipment"
              title="Tidak ada antrean check-out"
              description="Unit yang disetujui Admin/Owner akan muncul otomatis di sini."
            />
          ) : (
            <View className="gap-3">
              {checkoutQueue.map((b) => {
                const first = b.items[0];
                const meta = getItemMeta(first?.equipment_id, first?.unit_id);
                const unlocked = b.guarantee.status === "verified";

                return (
                  <GlassCard key={b.id} contentClassName="p-4 gap-3">
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1 gap-0.5">
                        <Text className="text-accentSoft text-[12px] font-semibold">
                          {meta.qr} · {meta.serial}
                        </Text>
                        <Text
                          className="text-surface text-[15.5px] font-semibold"
                          numberOfLines={1}
                        >
                          {meta.eqName}
                        </Text>
                        <Text className="text-surface/[0.6] text-[12.5px]">
                          Penerima: {b.renter_name} · {meta.kitCount} item kit
                        </Text>
                      </View>
                      <StatusBadge
                        label={unlocked ? "Jaminan Verified" : "Terkunci"}
                        tone={unlocked ? "success" : "warning"}
                        showDot
                      />
                    </View>

                    {unlocked && first ? (
                      <GlassButton
                        label="Mulai Check-out QC"
                        compact
                        onPress={() =>
                          router.push(`/qc/${first.id}?type=checkout`)
                        }
                        icon={
                          <ClipboardCheck
                            size={16}
                            color={colors.accentInk}
                            strokeWidth={2}
                          />
                        }
                        fullWidth
                      />
                    ) : (
                      <View className="flex-row items-center gap-2 bg-accentSoft/[0.1] border border-accentSoft/[0.28] rounded-xl px-3 py-2.5">
                        <Lock size={14} color={colors.accentSoft} strokeWidth={2} />
                        <Text className="text-accentSoft text-[12px] flex-1">
                          Check-out terkunci hingga Admin/Owner memverifikasi jaminan.
                        </Text>
                      </View>
                    )}
                  </GlassCard>
                );
              })}
            </View>
          )
        ) : checkinQueue.length === 0 ? (
          <EmptyState
            preset="equipment"
            title="Tidak ada unit menunggu check-in"
            description="Semua unit yang disewa sudah kembali dan lolos pemeriksaan QC."
          />
        ) : (
          <View className="gap-3">
            {checkinQueue.map((b) => {
              const first = b.items[0];
              const meta = getItemMeta(first?.equipment_id, first?.unit_id);
              const isOverdue = b.end_at.slice(0, 10) < today;
              const isDueToday = b.end_at.slice(0, 10) === today;

              return (
                <GlassCard key={b.id} contentClassName="p-4 gap-3">
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1 gap-0.5">
                      <Text className="text-accentSoft text-[12px] font-semibold">
                        {meta.qr} · {meta.serial}
                      </Text>
                      <Text
                        className="text-surface text-[15.5px] font-semibold"
                        numberOfLines={1}
                      >
                        {meta.eqName}
                      </Text>
                      <Text className="text-surface/[0.6] text-[12.5px]">
                        Penyewa: {b.renter_name} · Kembali{" "}
                        {formatShortDate(b.end_at)}
                      </Text>
                    </View>
                    <StatusBadge
                      label={
                        isOverdue
                          ? "Terlambat"
                          : isDueToday
                            ? "Jatuh Tempo"
                            : "Aktif"
                      }
                      tone={
                        isOverdue ? "danger" : isDueToday ? "warning" : "accent"
                      }
                      showDot
                    />
                  </View>

                  {first ? (
                    <GlassButton
                      label="Mulai Check-in & Cek Kerusakan"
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
                  ) : null}
                </GlassCard>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
