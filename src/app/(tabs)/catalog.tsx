import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR } from "@/lib/format";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { CatalogSkeleton } from "@/components/ui/ScreenSkeletons";
import type { Equipment } from "@/types/database";

const CATALOG_HERO_BG = require("../../../assets/images/bg2.jpeg");
const HERO_HEIGHT = 224;
const SHEET_OVERLAP = 32;
const SEARCH_PILL_HEIGHT = 46;
const SEARCH_HALO_PAD = 4;
const SEARCH_SEAM_TOP =
  HERO_HEIGHT - SHEET_OVERLAP - (SEARCH_PILL_HEIGHT + SEARCH_HALO_PAD * 2) / 2;

export default function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const { canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { onTabBarScroll } = useTabBarCollapse();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);

  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [categoryOverride, setCategoryOverride] = useState<{
    fromParam: string | undefined;
    value: string;
  } | null>(null);

  const selectedCategory =
    categoryOverride && categoryOverride.fromParam === categoryId
      ? categoryOverride.value
      : categoryId ?? "all";

  const setSelectedCategory = (next: string) => {
    setCategoryOverride({ fromParam: categoryId, value: next });
  };

  const allCategoryOptions = useMemo(
    () => [{ id: "all", name: "Semua" }, ...categories],
    [categories]
  );

  const activeCategoryLabel =
    allCategoryOptions.find((c) => c.id === selectedCategory)?.name ?? "Semua";
  const hasActiveFilter = selectedCategory !== "all";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return equipments.filter((eq) => {
      if (!eq.is_active) return false;
      if (selectedCategory !== "all" && eq.category_id !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        eq.name.toLowerCase().includes(q) ||
        eq.brand.toLowerCase().includes(q) ||
        Object.values(eq.specs).some((v) => v.toLowerCase().includes(q))
      );
    });
  }, [equipments, query, selectedCategory]);

  const getUnitCounts = (equipmentId: string) => {
    const eqUnits = units.filter(
      (u) => u.equipment_id === equipmentId && u.status !== "retired"
    );
    const available = eqUnits.filter((u) => u.status === "available").length;
    return { available, total: eqUnits.length };
  };

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name ?? "Alat";

  const getCategoryModelCount = (catId: string) =>
    catId === "all"
      ? equipments.filter((e) => e.is_active).length
      : equipments.filter((e) => e.is_active && e.category_id === catId).length;

  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(22).stiffness(230).mass(0.85);

  if (showSkeleton) return <CatalogSkeleton />;

  const renderItem = ({ item }: { item: Equipment }) => {
    const counts = getUnitCounts(item.id);
    return (
      <GlassCard
        onPress={() => router.push(`/equipment/${item.id}`)}
        contentClassName="flex-row gap-3 p-3"
        accessibilityLabel={`${item.name}, ${formatIDR(item.daily_rate)} per hari, ${counts.available} unit tersedia`}
      >
        <View className="w-[92px] h-[92px] rounded-[14px] overflow-hidden bg-baseElevated border border-surface/[0.14]">
          {item.thumbnail_url ? (
            <Image
              source={{ uri: item.thumbnail_url }}
              style={{ width: 92, height: 92 }}
              contentFit="cover"
              transition={180}
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Camera size={24} color={colors.textMuted} strokeWidth={1.6} />
            </View>
          )}
        </View>

        <View className="flex-1 justify-between gap-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text
              className="flex-1 text-surface/[0.68] text-[12px] font-medium"
              numberOfLines={1}
            >
              {item.brand} · {getCategoryName(item.category_id)}
            </Text>
            <StatusBadge
              label={
                counts.available > 0
                  ? `${counts.available}/${counts.total} Siap`
                  : "Penuh"
              }
              tone={counts.available > 0 ? "success" : "warning"}
              showDot
            />
          </View>

          <Text
            className="text-surface text-[15.5px] font-semibold"
            numberOfLines={2}
          >
            {item.name}
          </Text>

          <View className="flex-row items-baseline gap-1">
            <Text className="text-accentSoft text-[15px] font-bold">
              {formatIDR(item.daily_rate)}
            </Text>
            <Text className="text-surface/[0.68] text-[12px]">/ hari</Text>
          </View>

          <Text className="text-surface/[0.48] text-[11.5px]" numberOfLines={1}>
            {item.kit_templates.length} item kelengkapan kit · Deposit{" "}
            {formatIDR(item.deposit_amount)}
          </Text>
        </View>
      </GlassCard>
    );
  };

  return (
    <View className="flex-1 bg-base">
      {/* Top Full-Bleed Studio Vault Banner (assets/images/bg2.jpeg) */}
      <View className="w-full bg-baseElevated" style={{ height: HERO_HEIGHT }}>
        <Image
          source={CATALOG_HERO_BG}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={180}
          accessibilityLabel="Rak inventaris alat produksi StudioKit"
        />
        <View
          pointerEvents="none"
          className="absolute inset-0 bg-black/[0.38]"
        />

        {/* Overlaid Centered Header Title & Owner/Admin Add Button */}
        <View
          className="absolute left-5 right-5 flex-row items-center justify-between"
          style={{ top: Math.max(insets.top, 14) + 12 }}
        >
          <View className="w-11 h-11" />

          <View className="flex-1 items-center gap-0.5">
            <Text className="text-surface text-[24px] font-bold tracking-[-0.4px] text-center">
              Katalog Alat
            </Text>
            <Text className="text-surface/[0.82] text-[12.5px] text-center">
              {filtered.length} model siap cek per nomor seri
            </Text>
          </View>

          {canManageInventory ? (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push("/equipment/form");
              }}
              accessibilityRole="button"
              accessibilityLabel="Tambah alat baru ke katalog"
              className="w-11 h-11 rounded-[14px] bg-accent items-center justify-center active:opacity-80"
            >
              <Plus size={20} color={colors.accentInk} strokeWidth={2.2} />
            </Pressable>
          ) : (
            <View className="w-11 h-11" />
          )}
        </View>
      </View>

      {/* Curved Dark Sheet Overlapping Hero Banner */}
      <View
        className="flex-1 rounded-t-[32px] bg-base pt-11"
        style={{ marginTop: -SHEET_OVERLAP }}
      >
        {/* Equipment List */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          onScroll={onTabBarScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 4,
            paddingBottom: 120,
          }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          ListEmptyComponent={
            <StateView
              mode="empty"
              title="Alat tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau pilih kategori lain melalui tombol filter."
              actionLabel="Reset Filter"
              onAction={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
            />
          }
        />
      </View>

      {/* Outside tap dismiss layer when filter dropdown is open */}
      {filterOpen ? (
        <Pressable
          onPress={() => setFilterOpen(false)}
          accessibilityLabel="Tutup menu filter kategori"
          style={StyleSheet.absoluteFill}
          className="z-10"
        />
      ) : null}

      {/* Seam Floating Search Pill + Expandable Filter Dropdown Button */}
      <View
        pointerEvents="box-none"
        className="absolute left-5 right-5 z-20"
        style={{ top: SEARCH_SEAM_TOP }}
      >
        <Animated.View
          layout={layoutTransition}
          className="flex-row items-center gap-2"
        >
          {/* Search Input Pill */}
          <Animated.View
            layout={layoutTransition}
            className="flex-1 rounded-full bg-base"
            style={[styles.searchHalo, { padding: SEARCH_HALO_PAD }]}
          >
            <View
              className="rounded-full overflow-hidden border border-accentSoft/[0.48] bg-[#161616]/[0.95] flex-row items-center px-4 gap-2"
              style={{ height: SEARCH_PILL_HEIGHT }}
            >
              {Platform.OS !== "web" ? (
                <BlurView
                  intensity={42}
                  tint="dark"
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Search size={17} color={colors.accentSoft} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Cari kamera, lensa..."
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.accentSoft}
                cursorColor={colors.accentSoft}
                returnKeyType="search"
                onFocus={() => setFilterOpen(false)}
                className="flex-1 text-surface text-[14px] py-1"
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
            </View>
          </Animated.View>

          {/* Expandable Filter Icon Button on the Right */}
          <Animated.View
            layout={layoutTransition}
            className="rounded-full bg-base"
            style={[styles.searchHalo, { padding: SEARCH_HALO_PAD }]}
          >
            <Pressable
              onPress={() => {
                haptics.light();
                setFilterOpen((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: filterOpen }}
              accessibilityLabel={`Filter kategori, saat ini ${activeCategoryLabel}`}
              className={[
                "rounded-full overflow-hidden border flex-row items-center justify-center active:opacity-80",
                filterOpen || hasActiveFilter
                  ? "border-accentSoft/[0.58] bg-accent/[0.22]"
                  : "border-surface/[0.22] bg-[#161616]/[0.95]",
                filterOpen ? "px-3.5 gap-2" : "w-[46px]",
              ].join(" ")}
              style={{ height: SEARCH_PILL_HEIGHT }}
            >
              {Platform.OS !== "web" ? (
                <BlurView
                  intensity={42}
                  tint="dark"
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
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
                    {activeCategoryLabel}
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

        {/* Clean Flat Dropdown Menu beneath the expanded Filter button (no shadow) */}
        {filterOpen ? (
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(180)}
            exiting={reducedMotion ? undefined : FadeOutUp.duration(130)}
            className="mt-2 self-end w-[224px] rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416]"
          >
            {allCategoryOptions.map((cat, idx) => {
              const active = selectedCategory === cat.id;
              const isLast = idx === allCategoryOptions.length - 1;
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
                    "min-h-[46px] flex-row items-center justify-between px-4 py-2.5 active:bg-surface/[0.08]",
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
                          ? "text-accentSoft text-[14px] font-semibold"
                          : "text-surface text-[14px] font-medium"
                      }
                      numberOfLines={1}
                    >
                      {cat.name}
                    </Text>
                    <Text className="text-surface/[0.45] text-[12px]">
                      ({getCategoryModelCount(cat.id)})
                    </Text>
                  </View>
                  {active ? (
                    <Check size={16} color={colors.accentSoft} strokeWidth={2.2} />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  searchHalo: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  },
});
