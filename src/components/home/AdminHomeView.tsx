import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronRight,
  Clock,
  Lock,
  Plus,
  Receipt,
  ShieldCheck,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useNotifications } from "@/hooks/useNotifications";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useTabSkeleton } from "@/hooks/useTabSkeleton";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatDateTime,
  formatIDR,
  formatShortDate,
  getGuaranteeTypeLabel,
} from "@/lib/format";
import { Bell } from "@/components/animate-ui/icons/bell";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TabPanelSkeleton } from "@/components/ui/ScreenSkeletons";

type AdminInboxTab = "guarantees" | "payments";

export function AdminHomeView() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { user, isDemoMode } = useAuth();
  const { unreadCount } = useNotifications();
  const { onTabBarScroll } = useTabBarCollapse();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const payments = useStudioStore((s) => s.payments);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);

  const [inboxTab, setInboxTab] = useState<AdminInboxTab>("guarantees");
  const tabSwitching = useTabSkeleton(inboxTab, 220);
  const [bellRingCount, setBellRingCount] = useState(0);

  const pendingGuarantees = useMemo(
    () =>
      bookings.filter(
        (b) => b.guarantee.status === "pending" && b.status !== "cancelled"
      ),
    [bookings]
  );

  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === "pending"),
    [payments]
  );

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status === "active").slice(0, 3),
    [bookings]
  );

  if (!user) return null;

  const activeExposure = getAdminActiveExposure(user.id);
  const limitPct =
    user.guarantee_limit > 0
      ? Math.min(100, Math.round((activeExposure / user.guarantee_limit) * 100))
      : 0;

  const getEqName = (eqId?: string) =>
    equipments.find((e) => e.id === eqId)?.name ?? "Alat Produksi";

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
      {/* Admin Header */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-surface text-[24px] font-bold tracking-[-0.4px]">
            {user.full_name}
          </Text>
          <View className="flex-row items-center gap-2">
            <StatusBadge label="Admin Studio" tone="accent" />
            {isDemoMode ? <StatusBadge label="Demo Lokal" tone="neutral" /> : null}
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPressIn={() => setBellRingCount((c) => c + 1)}
            onPress={() => {
              haptics.light();
              router.push("/notifications" as never);
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka notifikasi"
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
        </View>
      </View>

      {/* Admin Internal Guarantor Quota Card (PRD Section 1.3 & 4) */}
      <GlassCard variant="glass" radiusSize="xl" contentClassName="p-5 gap-3.5">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <ShieldCheck size={18} color={colors.accentSoft} strokeWidth={1.9} />
            <Text className="text-surface text-[15px] font-semibold">
              Kuota Penjamin Internal Anda
            </Text>
          </View>
          <StatusBadge
            label={user.can_guarantee ? `${limitPct}%` : "Nonaktif"}
            tone={
              !user.can_guarantee
                ? "neutral"
                : limitPct >= 80
                  ? "danger"
                  : "success"
            }
          />
        </View>

        <View className="h-2 rounded-full bg-surface/[0.1] overflow-hidden">
          <View
            className={limitPct >= 80 ? "bg-danger h-full" : "bg-accent h-full"}
            style={{ width: `${limitPct}%` }}
          />
        </View>

        <View className="flex-row items-baseline justify-between">
          <View>
            <Text className="text-surface/[0.58] text-[11.5px]">
              Eksposur Aktif
            </Text>
            <Text className="text-surface text-[17px] font-bold">
              {formatIDR(activeExposure)}
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-surface/[0.58] text-[11.5px]">
              Plafon Limit
            </Text>
            <Text className="text-accentSoft text-[16px] font-bold">
              {formatIDR(user.guarantee_limit)}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5 pt-2 border-t border-surface/[0.1]">
          <Lock size={13} color={colors.textMuted} strokeWidth={1.9} />
          <Text className="text-surface/[0.58] text-[12px] flex-1">
            Anti self-approval aktif: tidak dapat menyetujui transaksi atas nama sendiri.
          </Text>
        </View>
      </GlassCard>

      {/* Segmented Verification Workbench: Guarantees vs Payments */}
      <View className="gap-3">
        <View
          accessibilityRole="tablist"
          className="flex-row bg-surface/[0.06] border border-surface/[0.12] rounded-2xl p-1 gap-1"
        >
          {[
            {
              id: "guarantees" as const,
              label: `Verifikasi Jaminan (${pendingGuarantees.length})`,
            },
            {
              id: "payments" as const,
              label: `Cek Bayar (${pendingPayments.length})`,
            },
          ].map((tab) => {
            const active = inboxTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  haptics.light();
                  setInboxTab(tab.id);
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
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tabSwitching ? (
          <TabPanelSkeleton variant="list" count={2} />
        ) : inboxTab === "guarantees" ? (
          pendingGuarantees.length === 0 ? (
            <EmptyState
              preset="bookings"
              title="Semua jaminan sudah diverifikasi"
              description="Tidak ada pengajuan jaminan yang menunggu persetujuan saat ini."
            />
          ) : (
            <View className="gap-2.5">
              {pendingGuarantees.map((b) => (
                <GlassCard
                  key={b.id}
                  onPress={() => router.push(`/booking/${b.id}`)}
                  contentClassName="p-4 gap-2"
                >
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-accentSoft text-[12px] font-semibold">
                        {getGuaranteeTypeLabel(b.guarantee.guarantee_type)}
                      </Text>
                      <Text
                        className="text-surface text-[15.5px] font-semibold mt-0.5"
                        numberOfLines={1}
                      >
                        {b.renter_name} · {getEqName(b.items[0]?.equipment_id)}
                      </Text>
                    </View>
                    <StatusBadge label="Menunggu" tone="warning" showDot />
                  </View>
                  <View className="flex-row items-center justify-between pt-2 border-t border-surface/[0.1]">
                    <Text className="text-surface/[0.6] text-[12.5px]">
                      {b.booking_code} · {formatIDR(b.total_price)}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <Text className="text-accentSoft text-[12.5px] font-semibold">
                        Periksa
                      </Text>
                      <ChevronRight
                        size={15}
                        color={colors.accentSoft}
                        strokeWidth={2}
                      />
                    </View>
                  </View>
                </GlassCard>
              ))}
            </View>
          )
        ) : pendingPayments.length === 0 ? (
          <EmptyState
            preset="default"
            title="Belum ada bukti transfer baru"
            description="Semua bukti pembayaran yang masuk sudah diperiksa."
          />
        ) : (
          <View className="gap-2.5">
            {pendingPayments.map((pay) => {
              const booking = bookings.find((b) => b.id === pay.booking_id);
              return (
                <GlassCard
                  key={pay.id}
                  onPress={() => router.push(`/booking/${pay.booking_id}`)}
                  contentClassName="flex-row items-center gap-3 p-4"
                >
                  <View className="w-10 h-10 rounded-xl bg-accent/[0.16] border border-accentSoft/[0.3] items-center justify-center">
                    <Receipt size={18} color={colors.accentSoft} strokeWidth={1.9} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-surface text-[14.5px] font-semibold">
                      {formatIDR(pay.amount)} · {pay.method}
                    </Text>
                    <Text className="text-surface/[0.62] text-[12px]">
                      {booking?.booking_code ?? pay.booking_id} ·{" "}
                      {formatDateTime(pay.created_at)}
                    </Text>
                  </View>
                  <ChevronRight
                    size={16}
                    color={colors.textSecondary}
                    strokeWidth={1.9}
                  />
                </GlassCard>
              );
            })}
          </View>
        )}
      </View>

      {/* Active Rentals Schedule */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-surface text-[16px] font-semibold">
            Sewa Sedang Berjalan ({activeBookings.length})
          </Text>
          <Pressable onPress={() => router.push("/(tabs)/admin-bookings")}>
            <Text className="text-accentSoft text-[13px] font-semibold">
              Lihat Semua
            </Text>
          </Pressable>
        </View>

        {activeBookings.length === 0 ? (
          <EmptyState
            preset="bookings"
            title="Tidak ada sewa aktif"
            description="Unit sedang berada di studio."
          />
        ) : (
          activeBookings.map((b) => (
            <GlassCard
              key={b.id}
              onPress={() => router.push(`/booking/${b.id}`)}
              contentClassName="flex-row items-center justify-between gap-3 p-3.5"
            >
              <View className="flex-1 gap-0.5">
                <Text className="text-surface text-[14.5px] font-semibold">
                  {b.renter_name} · {getEqName(b.items[0]?.equipment_id)}
                </Text>
                <View className="flex-row items-center gap-1.5">
                  <Clock size={12} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text className="text-surface/[0.62] text-[12px]">
                    Kembali {formatShortDate(b.end_at)}
                  </Text>
                </View>
              </View>
              <ChevronRight size={16} color={colors.textMuted} strokeWidth={1.9} />
            </GlassCard>
          ))
        )}
      </View>
    </ScrollView>
  );
}
