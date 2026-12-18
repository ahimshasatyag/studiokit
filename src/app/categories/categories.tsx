import React, { useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import {
  Aperture,
  Camera,
  LayoutGrid,
  Mic,
  Sun,
  Video,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useStudioStore } from "@/store/useStudioStore";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { CategoriesSkeleton } from "@/components/ui/ScreenSkeletons";

type IconComp = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

const CATEGORY_ICONS: Record<string, IconComp> = {
  all: LayoutGrid,
  camera: Camera,
  lens: Aperture,
  lighting: Sun,
  audio: Mic,
  grip: Video,
};

interface CategoryTile {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  isFeatured?: boolean;
}

export default function AllCategoriesScreen() {
  const haptics = useHaptics();
  const showSkeleton = useFocusSkeleton();
  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);

  const tiles = useMemo<CategoryTile[]>(() => {
    const allTile: CategoryTile = {
      id: "all",
      name: "Semua Alat",
      slug: "all",
      subtitle: `${units.filter((u) => u.status === "available").length} unit siap`,
      isFeatured: true,
    };

    const catTiles: CategoryTile[] = categories.map((cat) => {
      const models = equipments.filter(
        (e) => e.is_active && e.category_id === cat.id
      );
      const modelIds = new Set(models.map((m) => m.id));
      const catUnits = units.filter(
        (u) => modelIds.has(u.equipment_id) && u.status !== "retired"
      );
      const available = catUnits.filter((u) => u.status === "available").length;

      return {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        subtitle:
          available > 0
            ? `${available} unit siap`
            : `${models.length} model`,
      };
    });

    return [allTile, ...catTiles];
  }, [categories, equipments, units]);

  const rows = useMemo(() => {
    const result: (CategoryTile | null)[][] = [];
    for (let i = 0; i < tiles.length; i += 2) {
      result.push([tiles[i], tiles[i + 1] ?? null]);
    }
    return result;
  }, [tiles]);

  const openCategoryInCatalog = (categoryId: string) => {
    haptics.light();
    router.push({
      pathname: "/(tabs)/catalog",
      params: { categoryId },
    });
  };

  if (showSkeleton) return <CategoriesSkeleton />;

  return (
    <View className="flex-1 bg-base">
      <ScreenHeader title="Kategori" showBack centered />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 40,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        {rows.map((pair, rowIdx) => (
          <View key={`row-${rowIdx}`} className="flex-row gap-3.5">
            {pair.map((tile, colIdx) => {
              if (!tile) {
                return <View key={`empty-${colIdx}`} className="flex-1" />;
              }
              const Icon = CATEGORY_ICONS[tile.slug] ?? Camera;

              return (
                <GlassCard
                  key={tile.id}
                  variant={tile.isFeatured ? "glass" : "matte"}
                  onPress={() => openCategoryInCatalog(tile.id)}
                  className="flex-1"
                  contentClassName="min-h-[132px] items-center justify-center gap-2.5 px-3 py-5"
                  accessibilityLabel={`Buka kategori ${tile.name}, ${tile.subtitle}`}
                >
                  <View
                    className={[
                      "w-12 h-12 rounded-2xl items-center justify-center",
                      tile.isFeatured
                        ? "bg-accent"
                        : "bg-accent/[0.15] border border-accentSoft/[0.28]",
                    ].join(" ")}
                  >
                    <Icon
                      size={23}
                      strokeWidth={1.9}
                      color={
                        tile.isFeatured ? colors.accentInk : colors.accentSoft
                      }
                    />
                  </View>

                  <View className="items-center gap-0.5">
                    <Text
                      className="text-surface text-[15px] font-semibold text-center"
                      numberOfLines={1}
                    >
                      {tile.name}
                    </Text>
                    <Text
                      className="text-surface/[0.58] text-[12px] font-medium text-center"
                      numberOfLines={1}
                    >
                      {tile.subtitle}
                    </Text>
                  </View>
                </GlassCard>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
