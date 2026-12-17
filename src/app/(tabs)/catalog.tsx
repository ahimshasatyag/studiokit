import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { Camera, Plus, Search, X } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import type { Equipment } from "@/types/database";

export default function CatalogScreen() {
  const { canManageInventory } = useAuth();
  const { onTabBarScroll } = useTabBarCollapse();
  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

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
    const eqUnits = units.filter((u) => u.equipment_id === equipmentId && u.status !== "retired");
    const available = eqUnits.filter((u) => u.status === "available").length;
    return { available, total: eqUnits.length };
  };

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name ?? "Alat";

  const renderItem = ({ item }: { item: Equipment }) => {
    const counts = getUnitCounts(item.id);
    return (
      <GlassCard
        onPress={() => router.push(`/equipment/${item.id}`)}
        contentStyle={styles.cardRow}
        accessibilityLabel={`${item.name}, ${formatIDR(item.daily_rate)} per hari, ${counts.available} unit tersedia`}
      >
        <View style={styles.thumbWrap}>
          {item.thumbnail_url ? (
            <Image
              source={{ uri: item.thumbnail_url }}
              style={styles.thumb}
              contentFit="cover"
              transition={180}
            />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Camera size={24} color={colors.textMuted} strokeWidth={1.6} />
            </View>
          )}
        </View>

        <View style={styles.cardBody}>
          <View style={styles.metaTop}>
            <Text style={styles.brandText}>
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

          <Text style={styles.eqName} numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.priceLine}>
            <Text style={styles.rateText}>{formatIDR(item.daily_rate)}</Text>
            <Text style={styles.perDay}>/ hari</Text>
          </View>
          <Text style={styles.kitCount}>
            {item.kit_templates.length} item kelengkapan kit · Deposit {formatIDR(item.deposit_amount)}
          </Text>
        </View>
      </GlassCard>
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Katalog Alat"
        subtitle={`${filtered.length} model siap dicek ketersediaan per nomor seri`}
        rightSlot={
          canManageInventory ? (
            <Pressable
              onPress={() => router.push("/equipment/form")}
              accessibilityRole="button"
              accessibilityLabel="Tambah alat baru ke katalog"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Plus size={20} color={colors.accentInk} strokeWidth={2.2} />
            </Pressable>
          ) : null
        }
      />

      <View style={styles.controls}>
        <GlassInput
          value={query}
          onChangeText={setQuery}
          placeholder="Cari kamera, lensa, lighting, atau spesifikasi..."
          leftIcon={<Search size={18} color={colors.textSecondary} strokeWidth={1.8} />}
          rightSlot={
            query ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
                style={styles.clearBtn}
              >
                <X size={16} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            ) : null
          }
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {[{ id: "all", name: "Semua" }, ...categories].map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={
          <StateView
            mode="empty"
            title="Alat tidak ditemukan"
            description="Coba ubah kata kunci pencarian atau pilih kategori lain."
            actionLabel="Reset Filter"
            onAction={() => {
              setQuery("");
              setSelectedCategory("all");
            }}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.78,
  },
  controls: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  clearBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryScroll: {
    gap: spacing.sm,
    paddingRight: spacing.xl,
  },
  catChip: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    justifyContent: "center",
  },
  catChipActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  catText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  catTextActive: {
    color: colors.accentSoft,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: 120,
  },
  sep: {
    height: spacing.md,
  },
  cardRow: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  thumbWrap: {
    width: 92,
    height: 92,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.baseElevated,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  thumb: {
    width: 92,
    height: 92,
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
    justifyContent: "space-between",
    gap: 4,
  },
  metaTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  brandText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
  },
  eqName: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  priceLine: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  rateText: {
    color: colors.accentSoft,
    fontSize: 15,
    fontWeight: "700",
  },
  perDay: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  kitCount: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
});
