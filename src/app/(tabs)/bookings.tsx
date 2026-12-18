import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Calendar, Plus } from "lucide-react-native";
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
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";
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
  const haptics = useHaptics();
  const { user } = useAuth();
  const showSkeleton = useFocusSkeleton();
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

  if (showSkeleton || !user) return <ListScreenSkeleton showSearch={false} />;

  const renderItem = ({ item }: { item: Booking }) => {
    const first = item.items[0];
    const eq = equipments.find((e) => e.id === first?.equipment_id);
    const unit = units.find((u) => u.id === first?.unit_id);

    return (
      <GlassCard
        onPress={() => router.push(`/booking/${item.id}`)}
        accessibilityLabel={`Detail booking ${item.booking_code}`}
      >
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1">
            <Text className="text-surface/[0.68] text-[12px] font-semibold">
              {item.booking_code}
            </Text>
            <Text
              className="text-surface text-[16px] font-semibold mt-0.5"
              numberOfLines={1}
            >
              {eq?.name ?? "Unit Produksi"}
            </Text>
            <Text className="text-surface/[0.48] text-[12.5px] mt-0.5">
              {item.renter_name} · {unit?.serial_number ?? "-"}
            </Text>
          </View>
          <StatusBadge
            label={getBookingStatusLabel(item.status)}
            tone={getBookingTone(item.status)}
            showDot
          />
        </View>

        <View className="flex-row items-center gap-1.5 mt-3">
          <Calendar size={14} color={colors.textSecondary} strokeWidth={1.8} />
          <Text className="text-surface/[0.68] text-[13px]">
            {formatShortDate(item.start_at)} s.d. {formatShortDate(item.end_at)}
          </Text>
        </View>

        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-surface/[0.14]">
          <GuaranteeBadge
            guarantee={item.guarantee}
            viewerRole={user.role}
            compact
          />
          <Text className="text-surface text-[15px] font-bold">
            {formatIDR(item.total_price)}
          </Text>
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Daftar Sewa"
        subtitle={`${filtered.length} transaksi sesuai hak akses`}
        rightSlot={
          user.role !== "staff_qc" ? (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push("/booking/create");
              }}
              accessibilityRole="button"
              accessibilityLabel="Buat pengajuan sewa baru"
              className="w-11 h-11 rounded-[14px] bg-accent items-center justify-center active:opacity-80"
            >
              <Plus size={20} color={colors.accentInk} strokeWidth={2.2} />
            </Pressable>
          ) : null
        }
      />

      <View className="mb-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {STATUS_FILTERS.map((tab) => {
            const active = filter === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  haptics.light();
                  setFilter(tab.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                className={[
                  "min-h-[38px] px-4 rounded-[14px] border justify-center active:opacity-75",
                  active
                    ? "bg-accent/[0.16] border-accentSoft/[0.42]"
                    : "bg-surface/[0.07] border-surface/[0.14]",
                ].join(" ")}
              >
                <Text
                  className={
                    active
                      ? "text-accentSoft text-[13px] font-semibold"
                      : "text-surface/[0.68] text-[13px] font-semibold"
                  }
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
            title="Belum ada transaksi di status ini"
            description="Ajukan sewa baru dari katalog atau ubah filter status untuk melihat riwayat lainnya."
            actionLabel={
              user.role !== "staff_qc" ? "Ajukan Sewa Baru" : "Tampilkan Semua"
            }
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
