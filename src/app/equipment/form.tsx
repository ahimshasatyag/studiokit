import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Camera,
  ImagePlus,
  Minus,
  Plus,
  QrCode,
  Trash2,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import { formatIDR } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassDialog } from "@/components/ui/GlassDialog";
import {
  Tabs,
  TabsContent,
  TabsContents,
  TabsList,
  TabsTrigger,
} from "@/components/ui/GlassTabs";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormScreenSkeleton } from "@/components/ui/ScreenSkeletons";

interface KitDraft {
  item_name: string;
  qty_default: number;
  is_critical: boolean;
}

interface SpecDraft {
  key: string;
  value: string;
}

export default function EquipmentFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { canManageInventory } = useAuth();
  const showSkeleton = useFocusSkeleton();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const upsertEquipment = useStudioStore((s) => s.upsertEquipment);
  const addUnit = useStudioStore((s) => s.addUnit);

  const existing = id ? equipments.find((e) => e.id === id) : undefined;

  const [activeTab, setActiveTab] = useState<"alat" | "aksesoris">("alat");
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

  const [specs, setSpecs] = useState<SpecDraft[]>(
    existing
      ? Object.entries(existing.specs).map(([key, value]) => ({ key, value }))
      : []
  );
  const [newSpecKey, setNewSpecKey] = useState("");
  const [newSpecVal, setNewSpecVal] = useState("");

  const [kitItems, setKitItems] = useState<KitDraft[]>(
    existing?.kit_templates.map((k) => ({
      item_name: k.item_name,
      qty_default: k.qty_default,
      is_critical: k.is_critical,
    })) ?? [{ item_name: "Unit Utama + Cap", qty_default: 1, is_critical: true }]
  );

  // Add Accessory Dialog state
  const [kitDialogOpen, setKitDialogOpen] = useState(false);
  const [draftKitName, setDraftKitName] = useState("");
  const [draftKitQty, setDraftKitQty] = useState(1);
  const [draftKitCritical, setDraftKitCritical] = useState(true);
  const [draftKitError, setDraftKitError] = useState<string | null>(null);

  // Optional immediate physical unit addition
  const [serialNumber, setSerialNumber] = useState("");
  const [qrCode, setQrCode] = useState("");

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    brand?: string;
    dailyRate?: string;
    unit?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (showSkeleton) return <FormScreenSkeleton showTabs />;

  if (!canManageInventory) {
    return (
      <View className="flex-1 bg-base">
        <ScreenHeader title="Kelola Alat" showBack centered />
        <View className="p-5">
          <ErrorState
            preset="permission"
            title="Akses terbatas"
            description="Hanya Owner atau Admin yang dapat menambah atau mengubah katalog inventaris."
            retryLabel="Kembali"
            onRetry={() => router.back()}
          />
        </View>
      </View>
    );
  }

  const parsedRate = Number(dailyRate.replace(/[^0-9]/g, "")) || 0;
  const parsedDeposit = Number(depositAmount.replace(/[^0-9]/g, "")) || 0;

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      haptics.success();
      setThumbnailUrl(res.assets[0].uri);
    }
  };

  const handleAddSpec = () => {
    if (!newSpecKey.trim() || !newSpecVal.trim()) return;
    haptics.light();
    setSpecs((prev) => [
      ...prev,
      { key: newSpecKey.trim(), value: newSpecVal.trim() },
    ]);
    setNewSpecKey("");
    setNewSpecVal("");
  };

  const openKitDialog = () => {
    haptics.light();
    setDraftKitName("");
    setDraftKitQty(1);
    setDraftKitCritical(true);
    setDraftKitError(null);
    setKitDialogOpen(true);
  };

  const handleConfirmAddKitItem = () => {
    if (!draftKitName.trim()) {
      haptics.error();
      setDraftKitError("Nama aksesori wajib diisi.");
      return;
    }
    haptics.success();
    setKitItems((prev) => [
      ...prev,
      {
        item_name: draftKitName.trim(),
        qty_default: Math.max(1, draftKitQty),
        is_critical: draftKitCritical,
      },
    ]);
    setKitDialogOpen(false);
  };

  const updateKitItem = (index: number, patch: Partial<KitDraft>) => {
    haptics.light();
    setKitItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const handleSave = async () => {
    setSubmitError(null);
    const nextErrors: typeof fieldErrors = {};

    if (!name.trim()) nextErrors.name = "Nama model alat wajib diisi.";
    if (!brand.trim()) nextErrors.brand = "Merek alat wajib diisi.";
    if (parsedRate <= 0) nextErrors.dailyRate = "Tarif harian harus lebih dari 0.";
    if (
      (serialNumber.trim() && !qrCode.trim()) ||
      (!serialNumber.trim() && qrCode.trim())
    ) {
      nextErrors.unit =
        "Isi kedua kolom Nomor Seri dan Kode QR, atau kosongkan keduanya.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      haptics.error();
      setActiveTab("alat");
      return;
    }

    const specsRecord: Record<string, string> = {};
    for (const s of specs) {
      if (s.key.trim() && s.value.trim()) {
        specsRecord[s.key.trim()] = s.value.trim();
      }
    }

    setSaving(true);
    const res = await upsertEquipment({
      id: existing?.id,
      category_id: categoryId,
      name,
      brand,
      daily_rate: parsedRate,
      deposit_amount: parsedDeposit,
      specs:
        Object.keys(specsRecord).length > 0
          ? specsRecord
          : existing?.specs ?? { Kategori: "Studio Production Gear" },
      thumbnail_url: thumbnailUrl || undefined,
      kit_templates: kitItems.filter((k) => k.item_name.trim()),
    });

    if (!res.ok || !res.data) {
      setSaving(false);
      haptics.error();
      setSubmitError(res.error ?? "Gagal menyimpan data alat.");
      return;
    }

    if (serialNumber.trim() && qrCode.trim()) {
      const unitRes = await addUnit(res.data.id, serialNumber, qrCode);
      if (!unitRes.ok) {
        setSaving(false);
        haptics.error();
        setSubmitError(
          unitRes.error ?? "Alat tersimpan, tetapi gagal menambah unit fisik."
        );
        return;
      }
    }

    setSaving(false);
    haptics.success();
    router.replace(`/equipment/${res.data.id}`);
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={existing ? "Edit Model Alat" : "Tambah Alat"}
        showBack
        centered
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 112 + insets.bottom,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Animate-UI Style Tabs: Alat & Aksesoris */}
        <Tabs
          value={activeTab}
          onValueChange={(next) => setActiveTab(next as "alat" | "aksesoris")}
        >
          <TabsList>
            <TabsTrigger value="alat">Alat</TabsTrigger>
            <TabsTrigger value="aksesoris">
              {`Aksesoris (${kitItems.length})`}
            </TabsTrigger>
          </TabsList>

          <TabsContents>
            {/* Tab 1: Alat */}
            <TabsContent value="alat">
              {/* Section 1: Photo Preview & Picker */}
              <View className="gap-3">
                <Text className="text-surface text-[15px] font-semibold">
                  1. Foto Katalog
                </Text>
                <View className="flex-row items-center gap-3.5">
                  <View className="w-20 h-20 rounded-xl overflow-hidden bg-baseElevated border border-surface/[0.14] items-center justify-center">
                    {thumbnailUrl.trim() ? (
                      <Image
                        source={{ uri: thumbnailUrl.trim() }}
                        style={{ width: 80, height: 80 }}
                        contentFit="cover"
                      />
                    ) : (
                      <Camera size={24} color={colors.textMuted} strokeWidth={1.6} />
                    )}
                  </View>
                  <View className="flex-1 gap-2">
                    <Text className="text-surface text-[14px] font-semibold">
                      {thumbnailUrl.trim() ? "Foto alat terpasang" : "Belum ada foto"}
                    </Text>
                    <GlassButton
                      label="Pilih dari Galeri"
                      variant="ghost"
                      compact
                      onPress={handlePickPhoto}
                      icon={
                        <ImagePlus
                          size={16}
                          color={colors.textPrimary}
                          strokeWidth={1.9}
                        />
                      }
                    />
                  </View>
                </View>

                <GlassInput
                  label="Atau tempel URL Foto (Opsional)"
                  value={thumbnailUrl}
                  onChangeText={setThumbnailUrl}
                  autoCapitalize="none"
                  placeholder="https://..."
                />
              </View>

              {/* Section 2: Model Identity & Pricing */}
              <View className="gap-4 pt-5 border-t border-surface/[0.12]">
                <Text className="text-surface text-[15px] font-semibold">
                  2. Informasi & Tarif Sewa
                </Text>
                <View className="gap-2">
                  <Text className="text-surface/[0.68] text-[13px] font-medium">
                    Kategori
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {categories.map((c) => {
                      const active = categoryId === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() => {
                            haptics.light();
                            setCategoryId(c.id);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          className={[
                            "min-h-[38px] px-3.5 rounded-[12px] border justify-center active:opacity-75",
                            active
                              ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                              : "bg-surface/[0.06] border-surface/[0.14]",
                          ].join(" ")}
                        >
                          <Text
                            className={
                              active
                                ? "text-accentSoft text-[13px] font-semibold"
                                : "text-surface/[0.68] text-[13px] font-medium"
                            }
                          >
                            {c.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <GlassInput
                  label="Nama Model Alat"
                  value={name}
                  onChangeText={(v) => {
                    setName(v);
                    if (fieldErrors.name) setFieldErrors((e) => ({ ...e, name: undefined }));
                  }}
                  error={fieldErrors.name}
                  placeholder="Contoh: Sony FX6 Cinema Line"
                />

                <GlassInput
                  label="Merek"
                  value={brand}
                  onChangeText={(v) => {
                    setBrand(v);
                    if (fieldErrors.brand) setFieldErrors((e) => ({ ...e, brand: undefined }));
                  }}
                  error={fieldErrors.brand}
                  placeholder="Contoh: Sony"
                />

                <View className="flex-row gap-3">
                  <GlassInput
                    containerClassName="flex-1"
                    label="Tarif Harian (Rp)"
                    value={dailyRate}
                    onChangeText={(v) => {
                      setDailyRate(v);
                      if (fieldErrors.dailyRate) {
                        setFieldErrors((e) => ({ ...e, dailyRate: undefined }));
                      }
                    }}
                    error={fieldErrors.dailyRate}
                    hint={parsedRate > 0 ? `${formatIDR(parsedRate)}/hari` : undefined}
                    keyboardType="numeric"
                    placeholder="750000"
                  />
                  <GlassInput
                    containerClassName="flex-1"
                    label="Deposit (Rp)"
                    value={depositAmount}
                    onChangeText={setDepositAmount}
                    hint={parsedDeposit > 0 ? formatIDR(parsedDeposit) : undefined}
                    keyboardType="numeric"
                    placeholder="1500000"
                  />
                </View>
              </View>

              {/* Section 3: Technical Specs */}
              <View className="gap-3 pt-5 border-t border-surface/[0.12]">
                <Text className="text-surface text-[15px] font-semibold">
                  3. Spesifikasi Teknis ({specs.length})
                </Text>
                {specs.map((sp, idx) => (
                  <View
                    key={`${sp.key}-${idx}`}
                    className="flex-row items-center justify-between gap-2 pb-2.5 border-b border-surface/[0.08]"
                  >
                    <View className="flex-1">
                      <Text className="text-surface/[0.58] text-[11.5px]">
                        {sp.key}
                      </Text>
                      <Text className="text-surface text-[13.5px] font-semibold">
                        {sp.value}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        haptics.light();
                        setSpecs((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Hapus spesifikasi ${sp.key}`}
                      className="w-9 h-9 items-center justify-center"
                    >
                      <Trash2 size={16} color={colors.danger} strokeWidth={1.8} />
                    </Pressable>
                  </View>
                ))}

                <View className="flex-row items-end gap-2">
                  <GlassInput
                    containerClassName="flex-1"
                    value={newSpecKey}
                    onChangeText={setNewSpecKey}
                    placeholder="Label (Sensor)"
                  />
                  <GlassInput
                    containerClassName="flex-1"
                    value={newSpecVal}
                    onChangeText={setNewSpecVal}
                    placeholder="Nilai (Full-Frame)"
                  />
                  <Pressable
                    onPress={handleAddSpec}
                    accessibilityRole="button"
                    accessibilityLabel="Tambah spesifikasi"
                    className="w-12 h-12 rounded-[14px] bg-surface/[0.12] border border-surface/[0.18] items-center justify-center active:opacity-75"
                  >
                    <Plus size={18} color={colors.accentSoft} strokeWidth={2.2} />
                  </Pressable>
                </View>
              </View>

              {/* Section 4: Optional Physical Unit Quick-Add */}
              <View className="gap-3.5 pt-5 border-t border-surface/[0.12]">
                <Text className="text-surface text-[15px] font-semibold">
                  4. Tambah Unit Fisik Baru (Opsional)
                </Text>
                <View className="flex-row items-center gap-2">
                  <QrCode size={16} color={colors.accentSoft} strokeWidth={1.9} />
                  <Text className="text-surface/[0.68] text-[12.5px] flex-1">
                    Langsung daftarkan satu nomor seri & kode label QR untuk model ini.
                  </Text>
                </View>
                <GlassInput
                  label="Nomor Seri Fisik"
                  value={serialNumber}
                  onChangeText={(v) => {
                    setSerialNumber(v);
                    if (fieldErrors.unit) setFieldErrors((e) => ({ ...e, unit: undefined }));
                  }}
                  autoCapitalize="characters"
                  placeholder="Contoh: SN-FX6-3011"
                />
                <GlassInput
                  label="Kode Label QR"
                  value={qrCode}
                  onChangeText={(v) => {
                    setQrCode(v);
                    if (fieldErrors.unit) setFieldErrors((e) => ({ ...e, unit: undefined }));
                  }}
                  error={fieldErrors.unit}
                  autoCapitalize="characters"
                  placeholder="Contoh: SK-FX6-001"
                />
              </View>
            </TabsContent>

            {/* Tab 2: Aksesoris (QC Kit Checklist Template) */}
            <TabsContent value="aksesoris">
              <View className="gap-1">
                <Text className="text-surface text-[16px] font-semibold">
                  Template Kelengkapan Kit QC
                </Text>
                <Text className="text-surface/[0.62] text-[13px] leading-5">
                  Atur daftar aksesori standar beserta jumlah dan status pemeriksaan wajib saat check-out dan check-in.
                </Text>
              </View>

              <View className="gap-3">
                {kitItems.length === 0 ? (
                  <View className="rounded-2xl bg-black/30 border border-surface/[0.1] p-4 items-center gap-1">
                    <Text className="text-surface text-[13.5px] font-semibold">
                      Belum ada aksesori kit
                    </Text>
                    <Text className="text-surface/[0.58] text-[12.5px] text-center">
                      Tambahkan baterai, charger, tutup lensa, atau kabel standar agar dicek tim QC.
                    </Text>
                  </View>
                ) : (
                  kitItems.map((item, idx) => (
                    <View
                      key={`${item.item_name}-${idx}`}
                      className={[
                        "flex-row items-center gap-2 pb-3",
                        idx < kitItems.length - 1 ? "border-b border-surface/[0.08]" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <View className="flex-1 gap-1.5">
                        <Text
                          className="text-surface text-[14px] font-medium"
                          numberOfLines={1}
                        >
                          {item.item_name}
                        </Text>
                        <Pressable
                          onPress={() =>
                            updateKitItem(idx, { is_critical: !item.is_critical })
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: item.is_critical }}
                          className={[
                            "self-start px-2 py-0.5 rounded-md border",
                            item.is_critical
                              ? "bg-accentSoft/[0.16] border-accentSoft/[0.38]"
                              : "bg-surface/[0.05] border-surface/[0.14]",
                          ].join(" ")}
                        >
                          <Text
                            className={
                              item.is_critical
                                ? "text-accentSoft text-[11px] font-semibold"
                                : "text-surface/[0.55] text-[11px] font-medium"
                            }
                          >
                            {item.is_critical ? "Wajib QC" : "Opsional"}
                          </Text>
                        </Pressable>
                      </View>

                      {/* Quantity stepper */}
                      <View className="flex-row items-center gap-1.5">
                        <Pressable
                          onPress={() =>
                            updateKitItem(idx, {
                              qty_default: Math.max(1, item.qty_default - 1),
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Kurangi jumlah ${item.item_name}`}
                          className="w-8 h-8 rounded-lg bg-surface/[0.08] border border-surface/[0.14] items-center justify-center"
                        >
                          <Minus size={14} color={colors.textPrimary} strokeWidth={2} />
                        </Pressable>
                        <Text className="w-6 text-center text-surface text-[13.5px] font-bold">
                          {item.qty_default}
                        </Text>
                        <Pressable
                          onPress={() =>
                            updateKitItem(idx, { qty_default: item.qty_default + 1 })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Tambah jumlah ${item.item_name}`}
                          className="w-8 h-8 rounded-lg bg-surface/[0.08] border border-surface/[0.14] items-center justify-center"
                        >
                          <Plus size={14} color={colors.textPrimary} strokeWidth={2} />
                        </Pressable>
                      </View>

                      <Pressable
                        onPress={() => {
                          haptics.light();
                          setKitItems((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Hapus ${item.item_name}`}
                        className="w-9 h-9 items-center justify-center"
                      >
                        <Trash2 size={16} color={colors.danger} strokeWidth={1.8} />
                      </Pressable>
                    </View>
                  ))
                )}

                <GlassButton
                  label="Tambah Aksesori"
                  variant="accent"
                  compact
                  onPress={openKitDialog}
                  icon={<Plus size={16} color={colors.accentSoft} strokeWidth={2.2} />}
                  fullWidth
                />
              </View>
            </TabsContent>
          </TabsContents>
        </Tabs>

        {submitError ? (
          <View
            accessibilityRole="alert"
            className="bg-danger/[0.14] border border-danger/[0.34] rounded-2xl p-3.5"
          >
            <Text className="text-danger text-[13px] font-medium">
              {submitError}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Safe-Area Sticky Bottom Save Bar */}
      <View
        className="absolute left-0 right-0 bottom-0 bg-[#0A0A0A]/[0.96] border-t border-surface/[0.14] px-5 pt-3.5"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <GlassButton
          label={existing ? "Simpan Perubahan Alat" : "Simpan ke Katalog"}
          onPress={handleSave}
          loading={saving}
          fullWidth
        />
      </View>

      {/* Animated Dialog for Adding QC Kit Accessory */}
      <GlassDialog
        visible={kitDialogOpen}
        onClose={() => setKitDialogOpen(false)}
        from="top"
        showCloseButton
        title="Tambah Aksesori Kit"
        description="Masukkan aksesori standar yang wajib diperiksa saat QC check-out dan check-in."
        footer={
          <>
            <GlassButton
              label="Batal"
              variant="ghost"
              compact
              onPress={() => setKitDialogOpen(false)}
            />
            <GlassButton
              label="Simpan Aksesori"
              compact
              onPress={handleConfirmAddKitItem}
            />
          </>
        }
      >
        <GlassInput
          label="Nama Aksesori"
          value={draftKitName}
          onChangeText={(v) => {
            setDraftKitName(v);
            if (draftKitError) setDraftKitError(null);
          }}
          error={draftKitError ?? undefined}
          placeholder="Contoh: Baterai NP-FZ100"
          autoFocus
        />

        <View className="flex-row items-center justify-between bg-surface/[0.05] border border-surface/[0.12] rounded-[14px] px-3.5 py-2.5">
          <Text className="text-surface text-[13.5px] font-medium">
            Jumlah Standar
          </Text>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => {
                haptics.light();
                setDraftKitQty((q) => Math.max(1, q - 1));
              }}
              accessibilityRole="button"
              accessibilityLabel="Kurangi jumlah standar"
              className="w-9 h-9 rounded-xl bg-surface/[0.08] border border-surface/[0.14] items-center justify-center"
            >
              <Minus size={15} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>
            <Text className="w-7 text-center text-surface text-[15px] font-bold">
              {draftKitQty}
            </Text>
            <Pressable
              onPress={() => {
                haptics.light();
                setDraftKitQty((q) => q + 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Tambah jumlah standar"
              className="w-9 h-9 rounded-xl bg-surface/[0.08] border border-surface/[0.14] items-center justify-center"
            >
              <Plus size={15} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        <View className="gap-1.5">
          <Text className="text-surface/[0.68] text-[13px] font-medium">
            Status Pemeriksaan QC
          </Text>
          <View className="flex-row gap-2">
            {[
              { value: true, label: "Wajib QC" },
              { value: false, label: "Opsional" },
            ].map((opt) => {
              const active = draftKitCritical === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => {
                    haptics.light();
                    setDraftKitCritical(opt.value);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  className={[
                    "flex-1 min-h-[42px] rounded-[12px] border items-center justify-center",
                    active
                      ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                      : "bg-surface/[0.06] border-surface/[0.14]",
                  ].join(" ")}
                >
                  <Text
                    className={
                      active
                        ? "text-accentSoft text-[13px] font-semibold"
                        : "text-surface/[0.68] text-[13px] font-medium"
                    }
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </GlassDialog>
    </KeyboardAvoidingView>
  );
}
