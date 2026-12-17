import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AlertTriangle, Check, Minus, Plus, X } from "lucide-react-native";
import type { ItemCondition } from "@/types/database";
import { colors, radius, spacing } from "@/theme/colors";
import { getConditionLabel } from "@/lib/format";
import { useHaptics } from "@/hooks/useHaptics";

export interface ChecklistDraftItem {
  item_name_snapshot: string;
  expected_qty: number;
  actual_qty: number;
  condition: ItemCondition;
  is_critical?: boolean;
  note: string;
}

export interface ChecklistItemRowProps {
  item: ChecklistDraftItem;
  onChange: (next: ChecklistDraftItem) => void;
}

const CONDITIONS: ItemCondition[] = ["ok", "missing", "damaged"];

export function ChecklistItemRow({ item, onChange }: ChecklistItemRowProps) {
  const haptics = useHaptics();

  const updateQty = (delta: number) => {
    const nextQty = Math.max(0, item.actual_qty + delta);
    haptics.light();
    onChange({
      ...item,
      actual_qty: nextQty,
      condition:
        nextQty === 0
          ? "missing"
          : item.condition === "missing" && nextQty > 0
            ? "ok"
            : item.condition,
    });
  };

  const setCondition = (cond: ItemCondition) => {
    haptics.light();
    onChange({
      ...item,
      condition: cond,
      actual_qty: cond === "missing" ? 0 : Math.max(1, item.actual_qty),
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.nameCol}>
          <View style={styles.titleRow}>
            <Text style={styles.itemName}>{item.item_name_snapshot}</Text>
            {item.is_critical ? (
              <Text style={styles.criticalTag}>Wajib</Text>
            ) : null}
          </View>
          <Text style={styles.expectedText}>
            Standar kit: {item.expected_qty} unit
          </Text>
        </View>

        <View style={styles.qtyWrap}>
          <Pressable
            onPress={() => updateQty(-1)}
            accessibilityRole="button"
            accessibilityLabel={`Kurangi jumlah ${item.item_name_snapshot}`}
            style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
          >
            <Minus size={16} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Text style={styles.qtyVal}>{item.actual_qty}</Text>
          <Pressable
            onPress={() => updateQty(1)}
            accessibilityRole="button"
            accessibilityLabel={`Tambah jumlah ${item.item_name_snapshot}`}
            style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
          >
            <Plus size={16} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.condRow}>
        {CONDITIONS.map((cond) => {
          const active = item.condition === cond;
          const activeStyle =
            cond === "ok"
              ? styles.condOk
              : cond === "missing"
                ? styles.condMissing
                : styles.condDamaged;
          const iconColor = active
            ? cond === "ok"
              ? colors.success
              : cond === "missing"
                ? colors.accentSoft
                : colors.danger
            : colors.textSecondary;

          return (
            <Pressable
              key={cond}
              onPress={() => setCondition(cond)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${item.item_name_snapshot} ${getConditionLabel(cond)}`}
              style={[styles.condBtn, active && activeStyle]}
            >
              {cond === "ok" ? (
                <Check size={14} color={iconColor} strokeWidth={2} />
              ) : cond === "missing" ? (
                <X size={14} color={iconColor} strokeWidth={2} />
              ) : (
                <AlertTriangle size={14} color={iconColor} strokeWidth={2} />
              )}
              <Text style={[styles.condText, active && { color: iconColor }]}>
                {getConditionLabel(cond)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {item.condition !== "ok" ? (
        <TextInput
          value={item.note}
          onChangeText={(text) => onChange({ ...item, note: text })}
          placeholder="Catatan kondisi (misal: goresan pada ring fokus / tutup lensa hilang)"
          placeholderTextColor={colors.textMuted}
          style={styles.noteInput}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  nameCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  itemName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  criticalTag: {
    color: colors.accentSoft,
    backgroundColor: colors.accentSoftTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    fontSize: 11,
    fontWeight: "600",
  },
  expectedText: {
    color: colors.textSecondary,
    fontSize: 12.5,
  },
  qtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  qtyBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.glassFillElevated,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
  qtyVal: {
    minWidth: 24,
    textAlign: "center",
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  condRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  condBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: "rgba(224,224,224,0.04)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  condOk: {
    backgroundColor: colors.successTint,
    borderColor: colors.successBorder,
  },
  condMissing: {
    backgroundColor: colors.warningTint,
    borderColor: colors.warningBorder,
  },
  condDamaged: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.dangerBorder,
  },
  condText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  noteInput: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontSize: 13,
  },
});
