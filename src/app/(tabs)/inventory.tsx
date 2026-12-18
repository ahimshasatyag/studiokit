import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  Easing,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  Archive,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Plus,
  QrCode,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useTabSkeleton } from "@/hooks/useTabSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR, getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/GlassTabs";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { InventorySkeleton, TabPanelSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Equipment, EquipmentUnit, UnitStatus } from "@/types/database";

type InventoryMode = "units" | "models";
type StatusFilter = "all" | UnitStatus;

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "available", label: "Tersedia" },
  { id: "rented", label: "Disewa" },
  { id: "maintenance", label: "Servis" },
  { id: "retired", label: "Nonaktif" },
];

function getUnitTone(status: UnitStatus): BadgeTone {
  switch (status) {
    case "available":
      return "success";
    case "rented":
      return "accent";
    case "maintenance":
      return "danger";
    case "retired":
      return "neutral";
  }
}

export default function InventoryScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { onTabBarScroll } = useTabBarCollapse();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const addUnit = useStudioStore((s) => s.addUnit);
  const updateUnitStatus = useStudioStore((s) => s.updateUnitStatus);

  const [mode, setMode] = useState<InventoryMode>("units");
  const tabSwitching = useTabSkeleton(mode, 220);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterLabel =
    STATUS_FILTERS.find((f) => f.id === statusFilter)?.label ?? "Semua";
  const hasActiveFilter = statusFilter !== "all";
  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.duration(220).easing(Easing.out(Easing.cubic));

  // Smooth directional tab panel transition (no bounce)
  const didMountTabRef = useRef(false);
  const tabOpacity = useSharedValue(1);
  const tabTranslateX = useSharedValue(0);

  useEffect(() => {
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    if (reducedMotion) {
      tabOpacity.set(1);
      tabTranslateX.set(0);
      return;
    }
    const dir = mode === "models" ? 1 : -1;
    tabOpacity.set(0);
    tabTranslateX.set(dir * 16);
    tabOpacity.set(
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })
    );
    tabTranslateX.set(
      withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
  }, [mode, reducedMotion, tabOpacity, tabTranslateX]);

  const tabContentStyle = useAnimatedStyle(() => ({
    opacity: tabOpacity.value,
    transform: [{ translateX: tabTranslateX.value }],
  }));

  // Quick-add physical unit dialog state
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [targetEqId, setTargetEqId] = useState(equipments[0]?.id ?? "");
  const [serialDraft, setSerialDraft] = useState("");
  const [qrDraft, setQrDraft] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [submittingUnit, setSubmittingUnit] = useState(false);

  const counts = useMemo(() => {
    const available = units.filter((u) => u.status === "available").length;
    const rented = units.filter((u) => u.status === "rented").length;
    const maintenance = units.filter((u) => u.status === "maintenance").length;
    const retired = units.filter((u) => u.status === "retired").length;
    return { available, rented, maintenance, retired, total: units.length };
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units.filter((u) => {
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (!q) return true;
      const eq = equipments.find((e) => e.id === u.equipment_id);
      return (
        u.serial_number.toLowerCase().includes(q) ||
        u.qr_code.toLowerCase().includes(q) ||
        (eq?.name.toLowerCase().includes(q) ?? false) ||
        (eq?.brand.toLowerCase().includes(q) ?? false)
      );
    });
  }, [units, equipments, statusFilter, query]);

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return equipments.filter((eq) => {
      if (!q) return true;
      const cat = categories.find((c) => c.id === eq.category_id)?.name ?? "";
      return (
        eq.name.toLowerCase().includes(q) ||
        eq.brand.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [equipments, categories, query]);

  if (showSkeleton) return <InventorySkeleton />;

  if (!canManageInventory) {
    return (
      <View className="flex-1 bg-base">
        <ScreenHeader title="Inventaris" centered />
        <View className="p-5">
          <ErrorState
            preset="permission"
            title="Khusus Owner & Admin"
            description="Pengelolaan inventaris unit fisik, nomor seri, dan template kit hanya tersedia untuk Owner atau Admin."
            retryLabel="Kembali ke Beranda"
            onRetry={() => router.replace("/(tabs)")}
          />
        </View>
      </View>
    );
  }

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name ?? "Alat";

  const openQuickAddUnit = (equipmentId?: string) => {
    haptics.light();
    setTargetEqId(equipmentId ?? equipments[0]?.id ?? "");
    setSerialDraft("");
    setQrDraft("");
    setDialogError(null);
    setUnitDialogOpen(true);
  };

  const handleConfirmAddUnit = async () => {
    setDialogError(null);
    if (!targetEqId) {
      setDialogError("Pilih model alat terlebih dahulu.");
      return;
    }
    setSubmittingUnit(true);
    const res = await addUnit(targetEqId, serialDraft, qrDraft);
    setSubmittingUnit(false);
    if (!res.ok) {
      haptics.error();
      setDialogError(res.error ?? "Gagal menambah unit fisik.");
      return;
    }
    haptics.success();
    setUnitDialogOpen(false);
  };

  const renderUnitRow = ({ item: u }: { item: EquipmentUnit }) => {
    const eq = equipments.find((e) => e.id === u.equipment_id);
    return (
      <GlassCard
        onPress={() => router.push(`/unit/${u.id}`)}
        contentClassName="p-3.5 gap-3"
        accessibilityLabel={`Kelola unit ${u.serial_number}, status ${getUnitStatusLabel(u.status)}`}
      >
        <View className="flex-row items-center gap-3">
          <View className="w-11 h-11 rounded-xl bg-accent/[0.15] border border-accentSoft/[0.28] items-center justify-center shrink-0">
            <QrCode size={19} color={colors.accentSoft} strokeWidth={1.9} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-surface text-[14.5px] font-bold" numberOfLines={1}>
              {u.serial_number}
            </Text>
            <Text className="text-surface/[0.66] text-[12.5px]" numberOfLines={1}>
              {eq?.name ?? "Model"} · QR: {u.qr_code}
            </Text>
          </View>
          <StatusBadge
            label={getUnitStatusLabel(u.status)}
            tone={getUnitTone(u.status)}
            showDot
          />
        </View>

        <View className="flex-row items-center justify-between pt-2.5 border-t border-surface/[0.1]">
          <Text className="text-surface/[0.52] text-[12px]">
            {eq ? `${formatIDR(eq.daily_rate)}/hari` : "-"}
          </Text>
          <View className="flex-row items-center gap-2">
            {u.status === "available" ? (
              <Pressable
                onPress={() => {
                  haptics.light();
                  void updateUnitStatus(u.id, "retired");
                }}
                accessibilityRole="button"
                accessibilityLabel={`Nonaktifkan unit ${u.serial_number}`}
                className="flex-row items-center gap-1 px-2.5 py-1 rounded-lg bg-surface/[0.06] border border-surface/[0.14] active:opacity-70"
              >
                <Archive size={12} color={colors.textSecondary} strokeWidth={1.9} />
                <Text className="text-surface/[0.72] text-[11.5px] font-medium">
                  Retire
                </Text>
              </Pressable>
            ) : u.status === "retired" ? (
              <Pressable
                onPress={() => {
                  haptics.light();
                  void updateUnitStatus(u.id, "available");
                }}
                accessibilityRole="button"
                accessibilityLabel={`Aktifkan kembali unit ${u.serial_number}`}
                className="flex-row items-center gap-1 px-2.5 py-1 rounded-lg bg-success/[0.12] border border-success/[0.3] active:opacity-70"
              >
                <Text className="text-success text-[11.5px] font-semibold">
                  Aktifkan
                </Text>
              </Pressable>
            ) : null}
            <View className="flex-row items-center gap-0.5">
              <Text className="text-accentSoft text-[12px] font-semibold">
                Detail
              </Text>
              <ChevronRight size={14} color={colors.accentSoft} strokeWidth={2} />
            </View>
          </View>
        </View>
      </GlassCard>
    );
  };

  const renderModelRow = ({ item: eq }: { item: Equipment }) => {
    const modelUnits = units.filter((u) => u.equipment_id === eq.id);
    const activeUnits = modelUnits.filter((u) => u.status !== "retired");
    const readyUnits = activeUnits.filter((u) => u.status === "available");

    return (
      <GlassCard
        onPress={() => router.push(`/equipment/${eq.id}`)}
        contentClassName="p-3.5 gap-3"
        accessibilityLabel={`Detail model ${eq.name}`}
      >
        <View className="flex-row gap-3">
          <View className="w-[74px] h-[74px] rounded-xl overflow-hidden bg-baseElevated border border-surface/[0.14]">
            {eq.thumbnail_url ? (
              <Image
                source={{ uri: eq.thumbnail_url }}
                style={{ width: 74, height: 74 }}
                contentFit="cover"
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Camera size={20} color={colors.textMuted} strokeWidth={1.6} />
              </View>
            )}
          </View>
          <View className="flex-1 justify-between">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-surface/[0.62] text-[12px] font-medium">
                {eq.brand} · {getCategoryName(eq.category_id)}
              </Text>
              <StatusBadge
                label={`${readyUnits.length}/${activeUnits.length} Siap`}
                tone={readyUnits.length > 0 ? "success" : "warning"}
                showDot
              />
            </View>
            <Text
              className="text-surface text-[15px] font-semibold"
              numberOfLines={1}
            >
              {eq.name}
            </Text>
            <Text className="text-accentSoft text-[13.5px] font-bold">
              {formatIDR(eq.daily_rate)}/hari · {eq.kit_templates.length} item kit
            </Text>
          </View>
        </View>

        <View className="flex-row gap-2 pt-2.5 border-t border-surface/[0.1]">
          <GlassButton
            label="Edit Model"
            variant="ghost"
            compact
            className="flex-1"
            icon={<Edit3 size={14} color={colors.textPrimary} strokeWidth={1.9} />}
            onPress={() => router.push(`/equipment/form?id=${eq.id}`)}
          />
          <GlassButton
            label="Tambah Unit"
            variant="accent"
            compact
            className="flex-1"
            icon={<Plus size={14} color={colors.accentSoft} strokeWidth={2.1} />}
            onPress={() => openQuickAddUnit(eq.id)}
          />
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Inventaris Studio"
        subtitle={`${equipments.length} model · ${counts.total} unit fisik`}
        rightSlot={
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/equipment/form");
            }}
            accessibilityRole="button"
            accessibilityLabel="Tambah model alat baru"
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
          accessibilityLabel="Tutup menu filter status unit"
          style={StyleSheet.absoluteFill}
          className="z-10"
        />
      ) : null}

      {/* Smooth Mode Switcher + Search Bar & Filter Icon */}
      <View className="px-5 pb-3 gap-3 z-20">
        <Tabs
          value={mode}
          onValueChange={(next) => {
            setFilterOpen(false);
            setMode(next as InventoryMode);
          }}
        >
          <TabsList>
            <TabsTrigger value="units">{`Unit Fisik (${counts.total})`}</TabsTrigger>
            <TabsTrigger value="models">{`Model Alat (${equipments.length})`}</TabsTrigger>
          </TabsList>
        </Tabs>

        <View className="relative">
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
                placeholder={
                  mode === "units"
                    ? "Cari nomor seri, kode QR, atau nama alat..."
                    : "Cari model alat, merek, atau kategori..."
                }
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
                  accessibilityLabel="Hapus pencarian inventaris"
                  className="w-7 h-7 items-center justify-center"
                >
                  <X size={15} color={colors.textSecondary} strokeWidth={2} />
                </Pressable>
              ) : null}
            </Animated.View>

            {mode === "units" ? (
              <Animated.View layout={layoutTransition}>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setFilterOpen((prev) => !prev);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: filterOpen }}
                  accessibilityLabel={`Filter status unit, saat ini ${activeFilterLabel}`}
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
            ) : null}
          </Animated.View>

          {/* Flat Floating Dropdown (no shadow) */}
          {mode === "units" && filterOpen ? (
            <Animated.View
              entering={reducedMotion ? undefined : FadeInDown.duration(170)}
              exiting={reducedMotion ? undefined : FadeOutUp.duration(120)}
              className="absolute right-0 top-[56px] w-[216px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
            >
              {STATUS_FILTERS.map((f, idx) => {
                const active = statusFilter === f.id;
                const isLast = idx === STATUS_FILTERS.length - 1;
                const count =
                  f.id === "all"
                    ? counts.total
                    : f.id === "available"
                      ? counts.available
                      : f.id === "rented"
                        ? counts.rented
                        : f.id === "maintenance"
                          ? counts.maintenance
                          : counts.retired;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      haptics.light();
                      setStatusFilter(f.id);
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
                        {f.label}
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
      </View>

      {/* Smooth Animated Tab Content */}
      <Animated.View style={tabSwitching ? undefined : tabContentStyle} className="flex-1">
        {tabSwitching ? (
          <View className="px-5">
            <TabPanelSkeleton variant="list" count={4} />
          </View>
        ) : mode === "units" ? (
          <FlatList
            data={filteredUnits}
            keyExtractor={(u) => u.id}
            renderItem={renderUnitRow}
            onScroll={onTabBarScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 124 }}
            ItemSeparatorComponent={() => <View className="h-3" />}
            ListEmptyComponent={
              <EmptyState
                preset={query ? "search" : "equipment"}
                title="Unit fisik tidak ditemukan"
                description="Coba ubah filter status atau daftarkan unit fisik baru."
                actionLabel="Tambah Unit Baru"
                onAction={() => openQuickAddUnit()}
              />
            }
          />
        ) : (
          <FlatList
            data={filteredModels}
            keyExtractor={(e) => e.id}
            renderItem={renderModelRow}
            onScroll={onTabBarScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 124 }}
            ItemSeparatorComponent={() => <View className="h-3" />}
            ListEmptyComponent={
              <EmptyState
                preset={query ? "search" : "equipment"}
                title="Model alat tidak ditemukan"
                description="Tambahkan model alat baru lengkap dengan tarif dan template kit QC."
                actionLabel="Tambah Model Alat"
                onAction={() => router.push("/equipment/form")}
              />
            }
          />
        )}
      </Animated.View>

      {/* Quick-Add Physical Unit Dialog */}
      <GlassDialog
        visible={unitDialogOpen}
        onClose={() => setUnitDialogOpen(false)}
        from="top"
        title="Tambah Unit Fisik"
        description="Daftarkan nomor seri dan kode QR unik agar unit dapat dilacak dan dijadwalkan anti double-booking."
        footer={
          <>
            <GlassButton
              label="Batal"
              variant="ghost"
              compact
              onPress={() => setUnitDialogOpen(false)}
            />
            <GlassButton
              label="Simpan Unit"
              compact
              loading={submittingUnit}
              onPress={handleConfirmAddUnit}
            />
          </>
        }
      >
        <View className="gap-3">
          <View className="gap-1.5">
            <Text className="text-surface/[0.68] text-[12.5px] font-medium">
              Model Alat
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {equipments.map((eq) => {
                const selected = eq.id === targetEqId;
                return (
                  <Pressable
                    key={eq.id}
                    onPress={() => {
                      haptics.light();
                      setTargetEqId(eq.id);
                    }}
                    className={[
                      "px-3 py-2 rounded-xl border",
                      selected
                        ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                        : "bg-surface/[0.06] border-surface/[0.14]",
                    ].join(" ")}
                  >
                    <Text
                      className={
                        selected
                          ? "text-accentSoft text-[12.5px] font-semibold"
                          : "text-surface/[0.72] text-[12.5px] font-medium"
                      }
                    >
                      {eq.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <GlassInput
            label="Nomor Seri Fisik"
            value={serialDraft}
            onChangeText={setSerialDraft}
            autoCapitalize="characters"
            placeholder="Contoh: SN-FX3-24090"
          />

          <GlassInput
            label="Kode Label QR"
            value={qrDraft}
            onChangeText={setQrDraft}
            autoCapitalize="characters"
            placeholder="Contoh: SK-FX3-003"
            error={dialogError ?? undefined}
          />
        </View>
      </GlassDialog>
    </View>
  );
}
