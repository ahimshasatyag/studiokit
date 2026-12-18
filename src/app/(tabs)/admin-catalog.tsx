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
import { Image } from "expo-image";
import Animated, {
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  QrCode,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR, getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { AdminCatalogSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Equipment, EquipmentUnit, UnitStatus } from "@/types/database";

type StockFilter = "all" | "ready" | "rented" | "maintenance" | "empty";

function getUnitTone(status: UnitStatus): BadgeTone {
  switch (status) {
    case "available":
      return "success";
    case "rented":
      return "accent";
    case "maintenance":
      return "warning";
    case "retired":
      return "neutral";
  }
}

export default function AdminCatalogScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user, canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { onTabBarScroll } = useTabBarCollapse();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const addUnit = useStudioStore((s) => s.addUnit);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterCount =
    (selectedCategory !== "all" ? 1 : 0) + (stockFilter !== "all" ? 1 : 0);
  const hasActiveFilter = activeFilterCount > 0;

  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(22).stiffness(230).mass(0.85);

  // Quick add unit dialog state
  const [unitModalEquipment, setUnitModalEquipment] = useState<Equipment | null>(null);
  const [serialInput, setSerialInput] = useState("");
  const [qrInput, setQrInput] = useState("");
  const [submittingUnit, setSubmittingUnit] = useState(false);

  const metrics = useMemo(() => {
    const activeModels = equipments.filter((e) => e.is_active).length;
    const readyUnits = units.filter((u) => u.status === "available").length;
    const rentedUnits = units.filter((u) => u.status === "rented").length;
    const maintenanceUnits = units.filter((u) => u.status === "maintenance").length;
    return { activeModels, readyUnits, rentedUnits, maintenanceUnits };
  }, [equipments, units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return equipments.filter((eq) => {
      if (!eq.is_active) return false;
      if (selectedCategory !== "all" && eq.category_id !== selectedCategory) {
        return false;
      }

      const eqUnits = units.filter(
        (u) => u.equipment_id === eq.id && u.status !== "retired"
      );
      const readyCount = eqUnits.filter((u) => u.status === "available").length;
      const rentedCount = eqUnits.filter((u) => u.status === "rented").length;
      const maintenanceCount = eqUnits.filter(
        (u) => u.status === "maintenance"
      ).length;

      if (stockFilter === "ready" && readyCount === 0) return false;
      if (stockFilter === "rented" && rentedCount === 0) return false;
      if (stockFilter === "maintenance" && maintenanceCount === 0) return false;
      if (
        stockFilter === "empty" &&
        !(
          readyCount === 0 &&
          (eqUnits.length === 0 || rentedCount + maintenanceCount === eqUnits.length)
        )
      ) {
        return false;
      }

      if (!q) return true;
      const matchesUnit = eqUnits.some(
        (u) =>
          u.serial_number.toLowerCase().includes(q) ||
          u.qr_code.toLowerCase().includes(q)
      );
      return (
        eq.name.toLowerCase().includes(q) ||
        eq.brand.toLowerCase().includes(q) ||
        matchesUnit
      );
    });
  }, [equipments, units, query, selectedCategory, stockFilter]);

  if (showSkeleton || !user) return <AdminCatalogSkeleton />;

  if (!canManageInventory) {
    return (
      <View className="flex-1 bg-base justify-center px-5">
        <ErrorState
          preset="permission"
          title="Akses Katalog Admin Terbatas"
          description="Halaman pengelolaan katalog dan nomor seri ini hanya tersedia untuk Admin dan Owner studio."
          retryLabel="Kembali ke Beranda"
          onRetry={() => router.replace("/(tabs)")}
        />
      </View>
    );
  }

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name ?? "Alat";

  const openQuickAddUnit = (eq: Equipment) => {
    haptics.light();
    const existingCount = units.filter((u) => u.equipment_id === eq.id).length;
    const prefix = eq.brand.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, "X");
    const seq = String(existingCount + 1).padStart(3, "0");
    setUnitModalEquipment(eq);
    setSerialInput(`${prefix}-${seq}`);
    setQrInput(`SK-${prefix}-${seq}`);
  };

  const handleCreateUnit = async () => {
    if (!unitModalEquipment) return;
    const serial = serialInput.trim();
    const qr = qrInput.trim() || `SK-${serial}`;
    if (!serial) {
      Alert.alert("Nomor Seri Wajib Diisi", "Masukkan nomor seri unit fisik.");
      return;
    }

    setSubmittingUnit(true);
    const res = await addUnit(unitModalEquipment.id, serial, qr);
    setSubmittingUnit(false);

    if (!res.ok) {
      haptics.error();
      Alert.alert("Gagal Menambah Unit", res.error ?? "Terjadi kesalahan.");
      return;
    }

    haptics.success();
    setUnitModalEquipment(null);
    setSerialInput("");
    setQrInput("");
  };

  const renderItem = ({ item }: { item: Equipment }) => {
    const eqUnits: EquipmentUnit[] = units.filter(
      (u) => u.equipment_id === item.id && u.status !== "retired"
    );
    const readyCount = eqUnits.filter((u) => u.status === "available").length;
    const criticalKitCount = item.kit_templates.filter((k) => k.is_critical).length;

    return (
      <GlassCard contentClassName="p-4 gap-3.5">
        {/* Top Row: Thumbnail + Info + Stock Status */}
        <Pressable
          onPress={() => {
            haptics.light();
            router.push(`/equipment/${item.id}`);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Buka detail ${item.name}`}
          className="flex-row gap-3 active:opacity-80"
        >
          <View className="w-[76px] h-[76px] rounded-[14px] overflow-hidden bg-baseElevated border border-surface/[0.14]">
            {item.thumbnail_url ? (
              <Image
                source={{ uri: item.thumbnail_url }}
                style={{ width: 76, height: 76 }}
                contentFit="cover"
                transition={160}
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Camera size={22} color={colors.textMuted} strokeWidth={1.6} />
              </View>
            )}
          </View>

          <View className="flex-1 justify-between gap-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text
                className="flex-1 text-surface/[0.62] text-[12px] font-medium"
                numberOfLines={1}
              >
                {item.brand} · {getCategoryName(item.category_id)}
              </Text>
              <StatusBadge
                label={
                  readyCount > 0
                    ? `${readyCount}/${eqUnits.length} Siap`
                    : "Stok Habis"
                }
                tone={readyCount > 0 ? "success" : "warning"}
                showDot
              />
            </View>

            <Text
              className="text-surface text-[15.5px] font-semibold"
              numberOfLines={1}
            >
              {item.name}
            </Text>

            <View className="flex-row items-baseline justify-between gap-2">
              <View className="flex-row items-baseline gap-1">
                <Text className="text-accentSoft text-[14.5px] font-bold">
                  {formatIDR(item.daily_rate)}
                </Text>
                <Text className="text-surface/[0.58] text-[11.5px]">/ hari</Text>
              </View>
              <Text className="text-surface/[0.52] text-[11.5px]">
                Deposit {formatIDR(item.deposit_amount)}
              </Text>
            </View>

            <Text className="text-surface/[0.48] text-[11.5px]" numberOfLines={1}>
              {item.kit_templates.length} item kit ({criticalKitCount} kritis)
            </Text>
          </View>
        </Pressable>

        {/* Physical Units Strip (Serial & Status per PRD Section 4.2) */}
        <View className="gap-1.5 pt-2.5 border-t border-surface/[0.1]">
          <Text className="text-surface/[0.55] text-[11px] font-semibold uppercase tracking-[0.5px]">
            Unit Fisik ({eqUnits.length})
          </Text>
          {eqUnits.length === 0 ? (
            <Text className="text-surface/[0.45] text-[12px]">
              Belum ada nomor seri aktif. Tambah unit fisik agar bisa dibooking.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-1.5">
              {eqUnits.map((u) => (
                <Pressable
                  key={u.id}
                  onPress={() => {
                    haptics.light();
                    router.push(`/unit/${u.id}`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Unit ${u.serial_number}, status ${getUnitStatusLabel(u.status)}`}
                  className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface/[0.06] border border-surface/[0.12] active:opacity-75"
                >
                  <QrCode size={12} color={colors.textSecondary} strokeWidth={1.9} />
                  <Text className="text-surface text-[12px] font-medium">
                    {u.serial_number}
                  </Text>
                  <StatusBadge
                    label={getUnitStatusLabel(u.status)}
                    tone={getUnitTone(u.status)}
                  />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Admin Quick Actions Row */}
        <View className="flex-row items-center gap-2 pt-2 border-t border-surface/[0.1]">
          <Pressable
            onPress={() => {
              haptics.light();
              router.push(`/equipment/form?id=${item.id}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Edit model ${item.name}`}
            className="flex-1 min-h-[40px] rounded-xl bg-surface/[0.07] border border-surface/[0.14] flex-row items-center justify-center gap-1.5 active:opacity-75"
          >
            <Pencil size={14} color={colors.textPrimary} strokeWidth={1.9} />
            <Text className="text-surface text-[12.5px] font-semibold">
              Edit Model
            </Text>
          </Pressable>

          <Pressable
            onPress={() => openQuickAddUnit(item)}
            accessibilityRole="button"
            accessibilityLabel={`Tambah unit fisik untuk ${item.name}`}
            className="flex-1 min-h-[40px] rounded-xl bg-accent/[0.18] border border-accentSoft/[0.42] flex-row items-center justify-center gap-1.5 active:opacity-75"
          >
            <Plus size={14} color={colors.accentSoft} strokeWidth={2.2} />
            <Text className="text-accentSoft text-[12.5px] font-semibold">
              Tambah Unit
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.light();
              router.push(`/equipment/${item.id}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Lihat detail ${item.name}`}
            className="w-10 min-h-[40px] rounded-xl bg-surface/[0.07] border border-surface/[0.14] items-center justify-center active:opacity-75"
          >
            <ChevronRight size={16} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader
        title="Katalog Admin"
        subtitle={`${metrics.activeModels} model · ${metrics.readyUnits} unit siap sewa`}
        rightSlot={
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => {
                haptics.light();
                router.push("/maintenance");
              }}
              accessibilityRole="button"
              accessibilityLabel="Buka daftar maintenance unit"
              className="w-11 h-11 rounded-[14px] bg-surface/[0.08] border border-surface/[0.16] items-center justify-center active:opacity-80"
            >
              <Wrench size={18} color={colors.textPrimary} strokeWidth={1.9} />
              {metrics.maintenanceUnits > 0 ? (
                <View className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-accent items-center justify-center">
                  <Text className="text-accentInk text-[10px] font-bold">
                    {metrics.maintenanceUnits}
                  </Text>
                </View>
              ) : null}
            </Pressable>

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
          </View>
        }
      />

      {/* Compact Stock KPI Strip */}
      <View className="flex-row gap-2 px-5 mb-3">
        {[
          { label: "Model", value: metrics.activeModels, tone: "text-surface" },
          { label: "Siap", value: metrics.readyUnits, tone: "text-success" },
          { label: "Disewa", value: metrics.rentedUnits, tone: "text-accentSoft" },
          { label: "Servis", value: metrics.maintenanceUnits, tone: "text-warning" },
        ].map((stat) => (
          <View
            key={stat.label}
            className="flex-1 rounded-2xl bg-surface/[0.06] border border-surface/[0.12] px-2.5 py-2 items-center"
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
          accessibilityLabel="Tutup menu filter katalog"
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
              placeholder="Cari model, brand, atau nomor seri..."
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

          {/* Filter Icon Button (Kategori & Status Stok) */}
          <Animated.View layout={layoutTransition}>
            <Pressable
              onPress={() => {
                haptics.light();
                setFilterOpen((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: filterOpen }}
              accessibilityLabel="Filter kategori dan status stok"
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
                  <Text className="text-surface text-[13px] font-semibold">
                    Filter
                  </Text>
                  <ChevronDown
                    size={15}
                    color={colors.accentSoft}
                    strokeWidth={2.2}
                    style={{ transform: [{ rotate: "180deg" }] }}
                  />
                </>
              ) : hasActiveFilter ? (
                <View className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-accent items-center justify-center">
                  <Text className="text-accentInk text-[10px] font-bold">
                    {activeFilterCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </Animated.View>
        </Animated.View>

        {/* Flat Floating Dropdown (Kategori & Status Stok, no shadow) */}
        {filterOpen ? (
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(170)}
            exiting={reducedMotion ? undefined : FadeOutUp.duration(120)}
            className="absolute right-5 top-[56px] w-[268px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
          >
            {/* Header & Reset */}
            <View className="flex-row items-center justify-between px-4 py-3 border-b border-surface/[0.1]">
              <Text className="text-surface text-[13px] font-semibold">
                Filter Katalog
              </Text>
              {hasActiveFilter ? (
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setSelectedCategory("all");
                    setStockFilter("all");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Reset semua filter"
                  className="active:opacity-70"
                >
                  <Text className="text-accentSoft text-[12px] font-semibold">
                    Reset
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Stock Filter Section */}
            <View className="px-4 py-3 border-b border-surface/[0.1] gap-2">
              <Text className="text-surface/[0.52] text-[11px] font-semibold uppercase tracking-[0.5px]">
                Status Stok
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "Semua" },
                    { id: "ready", label: "Tersedia" },
                    { id: "rented", label: "Disewa" },
                    { id: "maintenance", label: "Maintenance" },
                    { id: "empty", label: "Habis" },
                  ] as const
                ).map((f) => {
                  const active = stockFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => {
                        haptics.light();
                        setStockFilter(f.id);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      className={[
                        "min-h-[34px] px-3 rounded-xl border items-center justify-center active:opacity-75",
                        active
                          ? "bg-accent/[0.2] border-accentSoft/[0.48]"
                          : "bg-surface/[0.05] border-surface/[0.12]",
                      ].join(" ")}
                    >
                      <Text
                        className={
                          active
                            ? "text-accentSoft text-[12px] font-semibold"
                            : "text-surface/[0.68] text-[12px] font-medium"
                        }
                      >
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Category Section */}
            <View className="pt-2.5">
              <Text className="px-4 pb-1.5 text-surface/[0.52] text-[11px] font-semibold uppercase tracking-[0.5px]">
                Kategori
              </Text>
              {[{ id: "all", name: "Semua Kategori" }, ...categories].map(
                (cat, idx, arr) => {
                  const active = selectedCategory === cat.id;
                  const isLast = idx === arr.length - 1;
                  const count =
                    cat.id === "all"
                      ? equipments.filter((e) => e.is_active).length
                      : equipments.filter(
                          (e) => e.is_active && e.category_id === cat.id
                        ).length;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        haptics.light();
                        setSelectedCategory(cat.id);
                        setFilterOpen(false);
                      }}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: active }}
                      className={[
                        "min-h-[42px] flex-row items-center justify-between px-4 py-2 active:bg-surface/[0.08]",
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
                          {cat.name}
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
                }
              )}
            </View>
          </Animated.View>
        ) : null}
      </View>

      {/* Model List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListEmptyComponent={
          <EmptyState
            preset="search"
            title="Model alat tidak ditemukan"
            description="Ubah kata kunci pencarian, reset filter kategori, atau tambahkan model baru ke katalog studio."
            actionLabel="Tambah Model Baru"
            onAction={() => router.push("/equipment/form")}
          />
        }
      />

      {/* Quick Add Physical Unit Dialog */}
      <GlassDialog
        visible={Boolean(unitModalEquipment)}
        onClose={() => setUnitModalEquipment(null)}
        title="Tambah Unit Fisik"
        description={
          unitModalEquipment
            ? `Daftarkan nomor seri & QR baru untuk ${unitModalEquipment.name}.`
            : undefined
        }
        footer={
          <>
            <GlassButton
              label="Batal"
              variant="ghost"
              compact
              onPress={() => setUnitModalEquipment(null)}
            />
            <GlassButton
              label="Simpan Unit"
              variant="primary"
              compact
              loading={submittingUnit}
              onPress={handleCreateUnit}
              icon={<Package size={15} color={colors.accentInk} strokeWidth={2} />}
            />
          </>
        }
      >
        <View className="gap-3">
          <GlassInput
            label="Nomor Seri (Serial Number)"
            value={serialInput}
            onChangeText={setSerialInput}
            placeholder="Contoh: SNY-FX3-003"
            autoCapitalize="characters"
          />
          <GlassInput
            label="Kode QR Unit"
            value={qrInput}
            onChangeText={setQrInput}
            placeholder="Contoh: SK-FX3-003"
            autoCapitalize="characters"
          />
        </View>
      </GlassDialog>
    </View>
  );
}
