import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  Receipt,
  ShieldCheck,
  Wrench,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import {
  useNotifications,
  type NotificationCategory,
  type StudioNotification,
} from "@/hooks/useNotifications";
import { formatDateTime } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListScreenSkeleton } from "@/components/ui/ScreenSkeletons";

type FilterTab = "all" | "unread" | NotificationCategory;

function getCategoryIcon(
  category: NotificationCategory,
  priority: StudioNotification["priority"]
) {
  const color =
    priority === "danger"
      ? colors.danger
      : priority === "success"
        ? colors.success
        : priority === "warning"
          ? colors.accentSoft
          : colors.textPrimary;

  switch (category) {
    case "guarantee":
      return <ShieldCheck size={19} color={color} strokeWidth={1.9} />;
    case "booking":
      return <CalendarClock size={19} color={color} strokeWidth={1.9} />;
    case "qc":
      return <ClipboardCheck size={19} color={color} strokeWidth={1.9} />;
    case "payment":
      return <Receipt size={19} color={color} strokeWidth={1.9} />;
    case "maintenance":
      return <Wrench size={19} color={color} strokeWidth={1.9} />;
  }
}

function getCategoryLabel(category: NotificationCategory): string {
  switch (category) {
    case "guarantee":
      return "Penjamin";
    case "booking":
      return "Jadwal";
    case "qc":
      return "QC & Sync";
    case "payment":
      return "Pembayaran";
    case "maintenance":
      return "Maintenance";
  }
}

function getPriorityTone(priority: StudioNotification["priority"]): BadgeTone {
  switch (priority) {
    case "danger":
      return "danger";
    case "warning":
      return "warning";
    case "success":
      return "success";
    case "info":
      return "neutral";
  }
}

export default function NotificationsScreen() {
  const haptics = useHaptics();
  const { user, canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState<FilterTab>("all");

  const tabs = useMemo<{ id: FilterTab; label: string }[]>(() => {
    const base: { id: FilterTab; label: string }[] = [
      { id: "all", label: "Semua" },
      { id: "unread", label: `Belum Dibaca (${unreadCount})` },
      { id: "guarantee", label: "Penjamin" },
      { id: "booking", label: "Jadwal" },
      { id: "qc", label: "QC" },
    ];
    if (user?.role !== "staff_qc") {
      base.push({ id: "payment", label: "Pembayaran" });
    }
    if (canManageInventory) {
      base.push({ id: "maintenance", label: "Maintenance" });
    }
    return base;
  }, [unreadCount, user?.role, canManageInventory]);

  const filtered = useMemo(() => {
    if (filter === "all") return notifications;
    if (filter === "unread") return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const handleOpenNotification = (item: StudioNotification) => {
    haptics.light();
    void markRead(item.id);
    router.push(item.route as never);
  };

  if (showSkeleton) return <ListScreenSkeleton showBack showSearch={false} />;

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Notifikasi"
        showBack
        centered
        rightSlot={
          unreadCount > 0 ? (
            <Pressable
              onPress={() => {
                haptics.success();
                void markAllRead();
              }}
              accessibilityRole="button"
              accessibilityLabel="Tandai semua notifikasi sudah dibaca"
              className="w-11 h-11 rounded-[14px] bg-surface/[0.07] border border-surface/[0.14] items-center justify-center active:opacity-75"
            >
              <CheckCheck size={19} color={colors.accentSoft} strokeWidth={2} />
            </Pressable>
          ) : undefined
        }
      />

      {/* Filter Pills */}
      <View className="pb-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {tabs.map((tab) => {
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
                  "min-h-[38px] px-3.5 rounded-[14px] border justify-center active:opacity-75",
                  active
                    ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                    : "bg-surface/[0.07] border-surface/[0.14]",
                ].join(" ")}
              >
                <Text
                  className={
                    active
                      ? "text-accentSoft text-[13px] font-semibold"
                      : "text-surface/[0.68] text-[13px] font-medium"
                  }
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: 40,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell size={26} color={colors.textSecondary} strokeWidth={1.75} />}
            title={
              filter === "unread"
                ? "Semua notifikasi sudah dibaca"
                : "Belum ada notifikasi di kategori ini"
            }
            description="Pembaruan status penjaminan, jadwal jatuh tempo, inspeksi QC, dan pembayaran akan muncul otomatis di sini."
            actionLabel={filter !== "all" ? "Tampilkan Semua" : undefined}
            onAction={filter !== "all" ? () => setFilter("all") : undefined}
          />
        ) : (
          filtered.map((item) => (
            <GlassCard
              key={item.id}
              variant={item.read ? "matte" : "elevated"}
              onPress={() => handleOpenNotification(item)}
              className={!item.read ? "border-accentSoft/[0.34]" : ""}
              contentClassName="p-4 gap-2.5"
              accessibilityLabel={`${item.title}. ${item.body}`}
            >
              <View className="flex-row items-start gap-3">
                <View
                  className={[
                    "w-10 h-10 rounded-xl items-center justify-center border shrink-0",
                    item.priority === "danger"
                      ? "bg-danger/[0.14] border-danger/[0.3]"
                      : item.priority === "success"
                        ? "bg-success/[0.12] border-success/[0.28]"
                        : item.priority === "warning"
                          ? "bg-accent/[0.16] border-accentSoft/[0.32]"
                          : "bg-surface/[0.08] border-surface/[0.14]",
                  ].join(" ")}
                >
                  {getCategoryIcon(item.category, item.priority)}
                </View>

                <View className="flex-1 gap-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text
                      className="flex-1 text-surface text-[14.5px] font-semibold"
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    {!item.read ? (
                      <View className="w-2 h-2 rounded-full bg-accentSoft shrink-0" />
                    ) : null}
                  </View>

                  <Text className="text-surface/[0.72] text-[13px] leading-[19px]">
                    {item.body}
                  </Text>

                  <View className="flex-row items-center justify-between mt-1.5">
                    <StatusBadge
                      label={getCategoryLabel(item.category)}
                      tone={getPriorityTone(item.priority)}
                    />
                    <Text className="text-surface/[0.48] text-[11.5px]">
                      {formatDateTime(item.timestamp)}
                    </Text>
                  </View>
                </View>
              </View>
            </GlassCard>
          ))
        )}
      </ScrollView>
    </View>
  );
}
