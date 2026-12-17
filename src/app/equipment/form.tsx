import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Plus, Trash2 } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StateView } from "@/components/ui/StateView";

export default function EquipmentFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const haptics = useHaptics();
  const { canManageInventory } = useAuth();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const upsertEquipment = useStudioStore((s) => s.upsertEquipment);
  const addUnit = useStudioStore((s) => s.addUnit);

  const existing = id ? equipments.find((e) => e.id === id) : undefined;

  const [categoryId, setCategoryId] = useState(
    existing?.category_id ?? categories[0]?.id ?? "cat-cam"
  );
  const [name, setName] = useState(existing?.name ?? "");
  const [brand, setBrand] = useState(existing?.brand ?? "");
  const [dailyRate, setDailyRate] = useState(
    existing ? String(existing.daily_rate) : ""
  );
  const [depositAmount, setDepositAmount] = useState(
    existing ? String(existing.deposit_amount) : ""
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(existing?.thumbnail_url ?? "");
  const [kitItems, setKitItems] = useState(
    existing?.kit_templates.map((k) => ({
      item_name: k.item_name,
      qty_default: k.qty_default,
      is_critical: k.is_critical,
    })) ?? [{ item_name: "Unit Utama + Cap", qty_default: 1, is_critical: true }]
  );
  const [newKitName, setNewKitName] = useState("");

  // Optional immediate physical unit addition
  const [serialNumber, setSerialNumber] = useState("");
  const [qrCode, setQrCode] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!canManageInventory) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Kelola Alat" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Akses terbatas"
            description="Hanya Owner atau Admin yang dapat menambah atau mengubah katalog inventaris."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </View>
      </View>
    );
  }

  const handleAddKitItem = () => {
    if (!newKitName.trim()) return;
    haptics.light();
    setKitItems((prev) => [
      ...prev,
      { item_name: newKitName.trim(), qty_default: 1, is_critical: false },
    ]);
    setNewKitName("");
  };

  const handleSave = async () => {
    setError(null);
    const rate = Number(dailyRate.replace(/[^0-9]/g, ""));
    const deposit = Number(depositAmount.replace(/[^0-9]/g, "")) || 0;
    if (!name.trim() || !brand.trim() || rate <= 0) {
      setError("Lengkapi nama model, merek, dan tarif harian yang valid.");
      return;
    }

    setSaving(true);
    const res = await upsertEquipment({
      id: existing?.id,
      category_id: categoryId,
      name,
      brand,
      daily_rate: rate,
      deposit_amount: deposit,
      specs: existing?.specs ?? { Kategori: "Studio Production Gear" },
      thumbnail_url: thumbnailUrl || undefined,
      kit_templates: kitItems.filter((k) => k.item_name.trim()),
    });

    if (!res.ok || !res.data) {
      setSaving(false);
      haptics.error();
      setError(res.error ?? "Gagal menyimpan data alat.");
      return;
    }

    if (serialNumber.trim() && qrCode.trim()) {
      const unitRes = await addUnit(res.data.id, serialNumber, qrCode);
      if (!unitRes.ok) {
        setSaving(false);
        haptics.error();
        setError(unitRes.error ?? "Alat tersimpan, tetapi gagal menambah unit fisik.");
        return;
      }
    }

    setSaving(false);
    haptics.success();
    router.replace(`/equipment/${res.data.id}`);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={existing ? "Edit Model Alat" : "Tambah Alat Baru"}
        subtitle="Atur tarif harian, deposit, dan template kelengkapan QC"
        showBack
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.label}>Kategori</Text>
            <View style={styles.catGrid}>
              {categories.map((c) => {
                const active = categoryId === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoryId(c.id)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <GlassInput
              label="Nama Model Alat"
              value={name}
              onChangeText={setName}
              placeholder="Contoh: Sony FX6 Cinema Line"
            />
            <GlassInput
              label="Merek"
              value={brand}
              onChangeText={setBrand}
              placeholder="Contoh: Sony"
            />
            <GlassInput
              label="Tarif Harian (Rp)"
              value={dailyRate}
              onChangeText={setDailyRate}
              keyboardType="numeric"
              placeholder="Contoh: 750000"
            />
            <GlassInput
              label="Deposit Standar (Rp)"
              value={depositAmount}
              onChangeText={setDepositAmount}
              keyboardType="numeric"
              placeholder="Contoh: 1500000"
            />
            <GlassInput
              label="URL Foto Katalog (Opsional)"
              value={thumbnailUrl}
              onChangeText={setThumbnailUrl}
              autoCapitalize="none"
              placeholder="https://..."
            />
          </View>
        </GlassCard>

        {/* Kit Templates */}
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.sectionTitle}>Template Kelengkapan Kit QC</Text>
            {kitItems.map((item, idx) => (
              <View key={`${item.item_name}-${idx}`} style={styles.kitRow}>
                <Text style={styles.kitLabel} numberOfLines={1}>
                  {item.item_name} (x{item.qty_default})
                </Text>
                <Pressable
                  onPress={() =>
                    setKitItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${item.item_name}`}
                  style={styles.removeBtn}
                >
                  <Trash2 size={16} color={colors.danger} strokeWidth={1.8} />
                </Pressable>
              </View>
            ))}

            <View style={styles.addKitRow}>
              <GlassInput
                containerStyle={styles.flex1}
                value={newKitName}
                onChangeText={setNewKitName}
                placeholder="Tambah aksesori (misal: Baterai cadangan)"
              />
              <Pressable
                onPress={handleAddKitItem}
                accessibilityRole="button"
                accessibilityLabel="Tambahkan item kit"
                style={styles.plusBtn}
              >
                <Plus size={18} color={colors.accentInk} strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>
        </GlassCard>

        {/* Quick add physical unit */}
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.sectionTitle}>Tambah Unit Fisik Baru (Opsional)</Text>
            <GlassInput
              label="Nomor Seri Fisik"
              value={serialNumber}
              onChangeText={setSerialNumber}
              autoCapitalize="characters"
              placeholder="Contoh: SN-FX6-3011"
            />
            <GlassInput
              label="Kode Label QR"
              value={qrCode}
              onChangeText={setQrCode}
              autoCapitalize="characters"
              placeholder="Contoh: SK-FX6-001"
            />
          </View>
        </GlassCard>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <GlassButton
          label={existing ? "Simpan Perubahan Alat" : "Simpan ke Katalog"}
          onPress={handleSave}
          loading={saving}
          fullWidth
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  pad: {
    padding: spacing.xl,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.md,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  catChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
  },
  catChipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  catText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  catTextActive: {
    color: colors.accentSoft,
  },
  kitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.glassBorder,
  },
  kitLabel: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
  },
  removeBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  addKitRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  plusBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBox: {
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
});
