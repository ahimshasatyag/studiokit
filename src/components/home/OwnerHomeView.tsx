import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronRight,
  Plus,
  Shield,
  ShieldAlert,
  Wrench,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useNotifications } from "@/hooks/useNotifications";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
} from "@/lib/format";
import { Bell } from "@/components/animate-ui/icons/bell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";

export function OwnerHomeView() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { user, isDemoMode } = useAuth();
  const { unreadCount } = useNotifications();
  const { onTabBarScroll } = useTabBarCollapse();

  const profiles = useStudioStore((s) => s.profiles);
  const bookings = useStudioStore((s) => s.bookings);
  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);
  const maintenanceLogs = useStudioStore((s) => s.maintenanceLogs);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);

  const [bellRingCount, setBellRingCount] = useState(0);

  const stats = useMemo(() => {
    const confirmedRevenue = bookings
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + b.total_price, 0);
    const totalPenalty = bookings.reduce((sum, b) => sum + b.penalty_total, 0);
    const repairCosts = maintenanceLogs.reduce((sum, m) => sum + m.repair_cost, 0);

    const available = units.filter((u) => u.status === "available").length;
    const rented = units.filter((u) => u.status === "rented").length;
    const maintenance = units.filter((u) => u.status === "maintenance").length;
    const retired = units.filter((u) => u.status === "retired").length;
    const openMaintenance = maintenanceLogs.filter(
      (m) => m.status !== "resolved"
    ).length;

    return {
      confirmedRevenue,
      totalPenalty,
      repairCosts,
      available,
      rented,
      maintenance,
      retired,
      totalUnits: Math.max(units.length, 1),
      openMaintenance,
    };
  }, [bookings, units, maintenanceLogs]);

  const adminProfiles = useMemo(
    () => profiles.filter((p) => p.role === "admin"),
    [profiles]
  );

  const urgentBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.guarantee.status === "pending" || b.status === "active")
        .slice(0, 3),
    [bookings]
  );

  if (!user) return null;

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
        gap: 22,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Owner Header */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-surface text-[24px] font-bold tracking-[-0.4px]">
            {user.full_name}
          </Text>
          <View className="flex-row items-center gap-2">
            <StatusBadge label="Owner" tone="accent" />
            {isDemoMode ? <StatusBadge label="Demo Lokal" tone="neutral" /> : null}
          </View>
        </View>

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
      </View>

      {/* Executive Revenue & Asset Overview Card */}
      <GlassCard variant="glass" radiusSize="xl" contentClassName="p-5 gap-4">
        <View className="gap-1">
          <Text className="text-surface/[0.64] text-[12.5px] font-medium">
            Total Nilai Sewa Tercatat
          </Text>
          <Text className="text-surface text-[28px] font-bold tracking-[-0.6px]">
            {formatIDR(stats.confirmedRevenue)}
          </Text>
          <Text className="text-surface/[0.58] text-[12.5px]">
            Denda {formatIDR(stats.totalPenalty)} · Biaya servis{" "}
            {formatIDR(stats.repairCosts)}
          </Text>
        </View>

        <View className="flex-row gap-2.5">
          <GlassButton
            label="Tambah Alat"
            compact
            onPress={() => router.push("/equipment/form")}
            icon={<Plus size={16} color={colors.accentInk} strokeWidth={2.2} />}
            className="flex-1"
          />
          <GlassButton
            label={`Maintenance (${stats.openMaintenance})`}
            variant="ghost"
            compact
            onPress={() => router.push("/maintenance")}
            icon={<Wrench size={15} color={colors.accentSoft} strokeWidth={1.9} />}
            className="flex-1"
          />
        </View>
      </GlassCard>

      {/* Physical Fleet Distribution */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-surface text-[16px] font-semibold">
            Status Fisik Inventaris
          </Text>
          <Text className="text-surface/[0.58] text-[12.5px]">
            {units.length} unit terdaftar
          </Text>
        </View>

        <View className="bg-surface/[0.06] border border-surface/[0.14] rounded-2xl p-4 gap-3.5">
          {/* Proportional visual bar */}
          <View className="h-2.5 rounded-full overflow-hidden flex-row bg-surface/[0.08] gap-0.5">
            {stats.available > 0 ? (
              <View
                className="bg-success h-full"
                style={{ flex: stats.available }}
              />
            ) : null}
            {stats.rented > 0 ? (
              <View
                className="bg-accent h-full"
                style={{ flex: stats.rented }}
              />
            ) : null}
            {stats.maintenance > 0 ? (
              <View
                className="bg-danger h-full"
                style={{ flex: stats.maintenance }}
              />
            ) : null}
            {stats.retired > 0 ? (
              <View
                className="bg-surface/30 h-full"
                style={{ flex: stats.retired }}
              />
            ) : null}
          </View>

          <View className="flex-row justify-between">
            {[
              { label: "Tersedia", val: stats.available, dot: "bg-success" },
              { label: "Disewa", val: stats.rented, dot: "bg-accent" },
              { label: "Servis", val: stats.maintenance, dot: "bg-danger" },
              { label: "Nonaktif", val: stats.retired, dot: "bg-surface/40" },
            ].map((item) => (
              <View key={item.label} className="items-center gap-1">
                <View className="flex-row items-center gap-1.5">
                  <View className={`w-2 h-2 rounded-full ${item.dot}`} />
                  <Text className="text-surface text-[16px] font-bold">
                    {item.val}
                  </Text>
                </View>
                <Text className="text-surface/[0.6] text-[11.5px]">
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Owner-Exclusive: Admin Internal Guarantee Governance */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-surface text-[16px] font-semibold">
            Plafon Penjamin Internal Admin
          </Text>
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/profile");
            }}
            accessibilityRole="button"
            className="active:opacity-70"
          >
            <Text className="text-accentSoft text-[13px] font-semibold">
              Atur Limit
            </Text>
          </Pressable>
        </View>

        <View className="gap-2.5">
          {adminProfiles.map((adm) => {
            const used = getAdminActiveExposure(adm.id);
            const pct =
              adm.guarantee_limit > 0
                ? Math.min(100, Math.round((used / adm.guarantee_limit) * 100))
                : 0;
            return (
              <GlassCard
                key={adm.id}
                onPress={() => router.push("/(tabs)/profile")}
                contentClassName="p-4 gap-2.5"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-2.5 flex-1">
                    <Shield size={17} color={colors.accentSoft} strokeWidth={1.9} />
                    <Text
                      className="text-surface text-[14.5px] font-semibold"
                      numberOfLines={1}
                    >
                      {adm.full_name}
                    </Text>
                  </View>
                  <StatusBadge
                    label={adm.can_guarantee ? `${pct}% Terpakai` : "Nonaktif"}
                    tone={
                      !adm.can_guarantee
                        ? "neutral"
                        : pct >= 80
                          ? "danger"
                          : "success"
                    }
                  />
                </View>

                <View className="h-1.5 rounded-full bg-surface/[0.1] overflow-hidden">
                  <View
                    className={pct >= 80 ? "bg-danger h-full" : "bg-accentSoft h-full"}
                    style={{ width: `${pct}%` }}
                  />
                </View>

                <View className="flex-row items-center justify-between">
                  <Text className="text-surface/[0.62] text-[12px]">
                    Terpakai {formatIDR(used)}
                  </Text>
                  <Text className="text-surface/[0.78] text-[12px] font-semibold">
                    Batas {formatIDR(adm.guarantee_limit)}
                  </Text>
                </View>
              </GlassCard>
            );
          })}
        </View>
      </View>

      {/* Audit & Override Attention List */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-surface text-[16px] font-semibold">
            Pantauan Transaksi & Override
          </Text>
          <Pressable
            onPress={() => router.push("/(tabs)/transactions" as never)}
            accessibilityRole="button"
          >
            <Text className="text-accentSoft text-[13px] font-semibold">
              Lihat Semua
            </Text>
          </Pressable>
        </View>

        {urgentBookings.length === 0 ? (
          <EmptyState
            preset="bookings"
            title="Tidak ada transaksi mendesak"
            description="Semua persetujuan jaminan dan sewa aktif berada dalam batas aman."
          />
        ) : (
          <View className="gap-2.5">
            {urgentBookings.map((b) => (
              <GlassCard
                key={b.id}
                onPress={() => router.push(`/booking/${b.id}`)}
                contentClassName="p-4 gap-2.5"
              >
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-surface/[0.6] text-[12px] font-semibold">
                      {b.booking_code} · {b.renter_name}
                    </Text>
                    <Text
                      className="text-surface text-[15px] font-semibold mt-0.5"
                      numberOfLines={1}
                    >
                      {getEqName(b.items[0]?.equipment_id)}
                    </Text>
                  </View>
                  <StatusBadge
                    label={getBookingStatusLabel(b.status)}
                    tone={b.status === "pending" ? "warning" : "accent"}
                    showDot
                  />
                </View>
                <View className="flex-row items-center justify-between pt-2.5 border-t border-surface/[0.1]">
                  <GuaranteeBadge
                    guarantee={b.guarantee}
                    viewerRole={user.role}
                    compact
                  />
                  <View className="flex-row items-center gap-1">
                    {b.guarantee.status === "pending" ? (
                      <ShieldAlert
                        size={14}
                        color={colors.accentSoft}
                        strokeWidth={1.9}
                      />
                    ) : null}
                    <Text className="text-surface text-[13.5px] font-bold">
                      {formatIDR(b.total_price)}
                    </Text>
                    <ChevronRight
                      size={15}
                      color={colors.textMuted}
                      strokeWidth={1.9}
                    />
                  </View>
                </View>
                <Text className="text-surface/[0.5] text-[11.5px]">
                  Jadwal: {formatShortDate(b.start_at)} s.d.{" "}
                  {formatShortDate(b.end_at)}
                </Text>
              </GlassCard>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
