import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar } from "react-native-calendars";
import {
  Camera,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Edit3,
  QrCode,
  ShieldCheck,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useTabSkeleton } from "@/hooks/useTabSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR, getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import {
  EquipmentDetailSkeleton,
  TabPanelSkeleton,
} from "@/components/ui/ScreenSkeletons";

type DetailTab = "overview" | "units" | "calendar";

const HERO_HEIGHT = 292;

function getDateList(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  const cur = new Date(`${startIso.slice(0, 10)}T00:00:00`);
  const end = new Date(`${endIso.slice(0, 10)}T00:00:00`);
  let guard = 0;
  while (cur <= end && guard < 60) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export default function EquipmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { user, canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();

  const equipments = useStudioStore((s) => s.equipments);
  const categories = useStudioStore((s) => s.categories);
  const units = useStudioStore((s) => s.units);
  const bookings = useStudioStore((s) => s.bookings);

  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const tabSwitching = useTabSkeleton(activeTab, 220);

  const equipment = equipments.find((e) => e.id === id);
  const equipmentUnits = useMemo(
    () => units.filter((u) => u.equipment_id === id),
    [units, id]
  );

  const markedDates = useMemo(() => {
    const marks: Record<
      string,
      {
        marked?: boolean;
        dotColor?: string;
        selected?: boolean;
        selectedColor?: string;
      }
    > = {};
    const unitIds = new Set(equipmentUnits.map((u) => u.id));
    for (const b of bookings) {
      if (!["pending", "approved", "active"].includes(b.status)) continue;
      if (!b.items.some((i) => unitIds.has(i.unit_id))) continue;
      for (const dateStr of getDateList(b.start_at, b.end_at)) {
        marks[dateStr] = {
          marked: true,
          dotColor: colors.accentSoft,
          selected: true,
          selectedColor: "rgba(212, 88, 28, 0.34)",
        };
      }
    }
    return marks;
  }, [bookings, equipmentUnits]);

  if (showSkeleton) return <EquipmentDetailSkeleton />;

  if (!equipment) {
    return (
      <View className="flex-1 bg-base">
        <ScreenHeader title="Detail Alat" showBack centered />
        <View className="p-5">
          <ErrorState
            preset="notFound"
            title="Alat tidak ditemukan"
            description="Model alat ini mungkin sudah dinonaktifkan atau tautan tidak valid."
            retryLabel="Kembali ke Katalog"
            onRetry={() => router.replace("/(tabs)/catalog")}
          />
        </View>
      </View>
    );
  }

  const categoryName =
    categories.find((c) => c.id === equipment.category_id)?.name ??
    "Alat Produksi";
  const activeUnits = equipmentUnits.filter((u) => u.status !== "retired");
  const availableUnits = activeUnits.filter((u) => u.status === "available");
  const specEntries = Object.entries(equipment.specs);

  const handleBack = () => {
    haptics.light();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/catalog");
    }
  };

  return (
    <View className="flex-1 bg-base">
      <ScrollView
        contentContainerStyle={{
          paddingBottom: user?.role !== "staff_qc" ? 120 + insets.bottom : 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Full-Bleed Equipment Gallery Hero */}
        <View className="w-full bg-baseElevated" style={{ height: HERO_HEIGHT }}>
          {equipment.thumbnail_url ? (
            <Image
              source={{ uri: equipment.thumbnail_url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={200}
              accessibilityLabel={`Foto ${equipment.name}`}
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Camera size={40} color={colors.textMuted} strokeWidth={1.5} />
            </View>
          )}

          {/* Subtle top & bottom contrast scrim */}
          <View
            pointerEvents="none"
            className="absolute inset-0 bg-black/[0.28]"
          />
          <View
            pointerEvents="none"
            className="absolute left-0 right-0 bottom-0 h-28 bg-black/[0.55]"
          />

          {/* Floating Top Controls: Back + Owner/Admin Edit */}
          <View
            className="absolute left-5 right-5 flex-row items-center justify-between"
            style={{ top: Math.max(insets.top, 14) + 6 }}
          >
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              className="w-11 h-11 rounded-full bg-black/65 border border-surface/25 items-center justify-center active:opacity-75"
            >
              <ChevronLeft size={22} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>

            {canManageInventory ? (
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push(`/equipment/form?id=${equipment.id}`);
                }}
                accessibilityRole="button"
                accessibilityLabel="Edit alat ini"
                className="w-11 h-11 rounded-full bg-black/65 border border-surface/25 items-center justify-center active:opacity-75"
              >
                <Edit3 size={18} color={colors.accentSoft} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>

          {/* Availability Pill anchored cleanly above curved sheet */}
          <View className="absolute left-5 bottom-10">
            <StatusBadge
              label={
                availableUnits.length > 0
                  ? `${availableUnits.length} dari ${activeUnits.length} Unit Siap`
                  : "Semua Unit Terpakai"
              }
              tone={availableUnits.length > 0 ? "success" : "warning"}
              showDot
            />
          </View>
        </View>

        {/* Overlapping Curved Dark Sheet with Unified Single Card */}
        <View className="-mt-7 rounded-t-[32px] bg-base px-5 pt-6">
          <GlassCard variant="glass" radiusSize="xl" contentClassName="p-5 gap-5">
            {/* Identity & Deposit Summary */}
            <View className="gap-1.5">
              <Text className="text-accentSoft text-[13px] font-semibold">
                {equipment.brand} · {categoryName}
              </Text>
              <Text className="text-surface text-[24px] font-bold tracking-[-0.4px] leading-[30px]">
                {equipment.name}
              </Text>
              <View className="flex-row items-center gap-2 mt-1">
                <ShieldCheck size={15} color={colors.textSecondary} strokeWidth={1.85} />
                <Text className="text-surface/[0.66] text-[13px] flex-1">
                  Deposit standar {formatIDR(equipment.deposit_amount)} · bisa memakai penjamin terverifikasi
                </Text>
              </View>
            </View>

            {/* Segmented Detail Tabs */}
            <View
              accessibilityRole="tablist"
              className="flex-row bg-black/35 border border-surface/[0.12] rounded-2xl p-1 gap-1"
            >
              {[
                { id: "overview" as const, label: "Spesifikasi & Kit" },
                { id: "units" as const, label: `Unit (${equipmentUnits.length})` },
                { id: "calendar" as const, label: "Kalender" },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => {
                      haptics.light();
                      setActiveTab(tab.id);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    className={[
                      "flex-1 min-h-[40px] rounded-xl items-center justify-center px-2 active:opacity-80",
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

            {/* Tab 1: Specs & Standard Kit */}
            {tabSwitching ? (
              <TabPanelSkeleton
                variant={
                  activeTab === "calendar"
                    ? "calendar"
                    : activeTab === "units"
                      ? "list"
                      : "detail"
                }
                count={4}
              />
            ) : activeTab === "overview" ? (
              <View className="gap-5">
                {specEntries.length > 0 ? (
                  <View className="gap-2.5 pt-1 border-t border-surface/[0.1]">
                    <Text className="text-surface text-[15.5px] font-semibold pt-2">
                      Spesifikasi Teknis
                    </Text>
                    <View className="gap-2">
                      {specEntries.map(([key, val], idx) => (
                        <View
                          key={key}
                          className={[
                            "flex-row items-center justify-between gap-3 py-2",
                            idx > 0 ? "border-t border-surface/[0.08]" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <Text className="text-surface/[0.58] text-[13px]">
                            {key}
                          </Text>
                          <Text
                            className="text-surface text-[13.5px] font-semibold text-right flex-1"
                            numberOfLines={2}
                          >
                            {val}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                <View className="gap-2.5 pt-4 border-t border-surface/[0.1]">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-surface text-[15.5px] font-semibold">
                      Kelengkapan Kit QC
                    </Text>
                    <Text className="text-surface/[0.58] text-[12.5px]">
                      {equipment.kit_templates.length} item standar
                    </Text>
                  </View>

                  <View>
                    {equipment.kit_templates.map((kit, idx) => (
                      <View
                        key={kit.id}
                        className={[
                          "flex-row items-center gap-3 py-3",
                          idx > 0 ? "border-t border-surface/[0.08]" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <CheckSquare
                          size={16}
                          color={kit.is_critical ? colors.accentSoft : colors.textSecondary}
                          strokeWidth={1.9}
                        />
                        <Text className="flex-1 text-surface text-[14px]">
                          {kit.item_name}
                        </Text>
                        <Text className="text-surface/[0.68] text-[13px] font-semibold">
                          x{kit.qty_default}
                        </Text>
                        {kit.is_critical ? (
                          <View className="bg-accentSoft/[0.14] border border-accentSoft/[0.32] rounded-md px-1.5 py-0.5">
                            <Text className="text-accentSoft text-[11px] font-semibold">
                              Wajib
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            ) : null}

            {/* Tab 2: Physical Units by Serial Number */}
            {!tabSwitching && activeTab === "units" ? (
              <View className="pt-2 border-t border-surface/[0.1]">
                {equipmentUnits.length === 0 ? (
                  <EmptyState
                    preset="equipment"
                    title="Belum ada unit fisik terdaftar"
                    description="Tambahkan nomor seri dan kode QR unit agar model ini bisa dijadwalkan sewa."
                    actionLabel={canManageInventory ? "Tambah Unit Fisik" : undefined}
                    onAction={
                      canManageInventory
                        ? () => router.push(`/equipment/form?id=${equipment.id}`)
                        : undefined
                    }
                  />
                ) : (
                  equipmentUnits.map((u, idx) => (
                    <Pressable
                      key={u.id}
                      onPress={() => {
                        haptics.light();
                        router.push(`/unit/${u.id}`);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Buka unit ${u.serial_number}, status ${getUnitStatusLabel(u.status)}`}
                      className={[
                        "flex-row items-center gap-3 py-3 active:opacity-75",
                        idx > 0 ? "border-t border-surface/[0.08]" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <View className="w-10 h-10 rounded-xl bg-accent/[0.16] border border-accentSoft/[0.28] items-center justify-center">
                        <QrCode size={18} color={colors.accentSoft} strokeWidth={1.85} />
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="text-surface text-[14.5px] font-semibold">
                          {u.serial_number}
                        </Text>
                        <Text className="text-surface/[0.58] text-[12px]">
                          QR: {u.qr_code}
                        </Text>
                      </View>
                      <StatusBadge
                        label={getUnitStatusLabel(u.status)}
                        tone={
                          u.status === "available"
                            ? "success"
                            : u.status === "rented"
                              ? "accent"
                              : "danger"
                        }
                        showDot
                      />
                      <ChevronRight
                        size={16}
                        color={colors.textMuted}
                        strokeWidth={1.9}
                      />
                    </Pressable>
                  ))
                )}
              </View>
            ) : null}

            {/* Tab 3: Availability Calendar */}
            {!tabSwitching && activeTab === "calendar" ? (
              <View className="pt-2 border-t border-surface/[0.1] gap-3">
                <Calendar
                  markedDates={markedDates}
                  theme={{
                    calendarBackground: "transparent",
                    monthTextColor: colors.textPrimary,
                    dayTextColor: colors.textPrimary,
                    textDisabledColor: colors.textMuted,
                    todayTextColor: colors.accentSoft,
                    arrowColor: colors.accentSoft,
                    textSectionTitleColor: colors.textSecondary,
                  }}
                />
                <View className="flex-row items-center gap-4 pt-2 border-t border-surface/[0.08]">
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-2.5 h-2.5 rounded-full bg-accentSoft" />
                    <Text className="text-surface/[0.68] text-[12px]">
                      Ada jadwal booking
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-2.5 h-2.5 rounded-full bg-surface/30" />
                    <Text className="text-surface/[0.68] text-[12px]">
                      Validasi per nomor seri
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </GlassCard>
        </View>
      </ScrollView>

      {/* Safe-Area Sticky Bottom Action Dock */}
      {user?.role !== "staff_qc" ? (
        <View
          className="absolute left-0 right-0 bottom-0 bg-[#0A0A0A]/[0.96] border-t border-surface/[0.14] px-5 pt-3.5 flex-row items-center gap-4"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="gap-0.5">
            <Text className="text-surface/[0.58] text-[11.5px] font-medium">
              Tarif sewa
            </Text>
            <View className="flex-row items-baseline gap-1">
              <Text className="text-accentSoft text-[18px] font-bold">
                {formatIDR(equipment.daily_rate)}
              </Text>
              <Text className="text-surface/[0.6] text-[12px]">/ hari</Text>
            </View>
          </View>

          <View className="flex-1">
            <GlassButton
              label={
                activeUnits.length > 0 ? "Ajukan Sewa" : "Unit Belum Tersedia"
              }
              disabled={activeUnits.length === 0}
              onPress={() =>
                router.push(`/booking/create?equipmentId=${equipment.id}`)
              }
              fullWidth
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
