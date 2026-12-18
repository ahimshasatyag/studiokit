import React, { useMemo, useState } from "react";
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
import * as ImagePicker from "expo-image-picker";
import { Calendar } from "react-native-calendars";
import { Check, Minus, Plus, ShieldCheck, Upload, X } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useStudioStore } from "@/store/useStudioStore";
import {
  diffDaysInclusive,
  formatIDR,
  getGuaranteeTypeLabel,
  getUnitStatusLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormScreenSkeleton } from "@/components/ui/ScreenSkeletons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/GlassDialog";
import type { GuaranteeType } from "@/types/database";

const EXTRA_ACCESSORY_SUGGESTIONS = [
  "Baterai Ekstra NP-FZ100",
  "Kartu CFexpress 160GB",
  "Tripod Fluid Head",
  "Monitor Eksternal 7\"",
  "Kabel HDMI / XLR 5m",
];

const GUARANTEE_OPTIONS: { type: GuaranteeType; hint: string }[] = [
  { type: "deposit", hint: "Transfer deposit standar yang dikembalikan saat unit kembali aman." },
  { type: "document", hint: "Unggah foto KTP/SIM/PO ke bucket private (hanya dilihat Owner/Admin)." },
  { type: "external_person", hint: "Daftarkan penjamin eksternal (produser/perusahaan) beserta kontak aktif." },
  { type: "internal_admin", hint: "Ajukan penjaminan internal oleh Admin studio sesuai batas plafon." },
];

function getIsoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function CreateBookingScreen() {
  const { equipmentId: initialEqId } = useLocalSearchParams<{ equipmentId?: string }>();
  const haptics = useHaptics();

  const showSkeleton = useFocusSkeleton();
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const isUnitAvailableForRange = useStudioStore((s) => s.isUnitAvailableForRange);
  const createBooking = useStudioStore((s) => s.createBooking);

  const [equipmentId, setEquipmentId] = useState(
    initialEqId && equipments.some((e) => e.id === initialEqId)
      ? initialEqId
      : equipments[0]?.id ?? ""
  );

  const eqUnits = useMemo(
    () => units.filter((u) => u.equipment_id === equipmentId && u.status !== "retired"),
    [units, equipmentId]
  );

  const [unitId, setUnitId] = useState(eqUnits[0]?.id ?? "");
  const effectiveUnitId = eqUnits.some((u) => u.id === unitId)
    ? unitId
    : eqUnits[0]?.id ?? "";

  const [startAt, setStartAt] = useState(getIsoOffset(1));
  const [endAt, setEndAt] = useState(getIsoOffset(2));
  const [guaranteeType, setGuaranteeType] = useState<GuaranteeType>("deposit");
  const [externalName, setExternalName] = useState("");
  const [externalPhone, setExternalPhone] = useState("");
  const [docType, setDocType] = useState("KTP / SIM");
  const [docUri, setDocUri] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [extraAccessories, setExtraAccessories] = useState<
    { name: string; qty: number }[]
  >([]);
  const [accessoryDialogOpen, setAccessoryDialogOpen] = useState(false);
  const [accessoryName, setAccessoryName] = useState("");
  const [accessoryQty, setAccessoryQty] = useState(1);
  const [accessoryError, setAccessoryError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedEquipment = equipments.find((e) => e.id === equipmentId);
  const days = diffDaysInclusive(startAt, endAt);
  const estimatedRent = (selectedEquipment?.daily_rate ?? 0) * days;
  const estimatedDeposit =
    guaranteeType === "deposit" ? selectedEquipment?.deposit_amount ?? 0 : 0;

  const unitAvailable = effectiveUnitId
    ? isUnitAvailableForRange(effectiveUnitId, startAt, endAt)
    : false;

  if (showSkeleton) return <FormScreenSkeleton />;

  const handleDayPress = (dayStr: string) => {
    haptics.light();
    if (!startAt || (startAt && endAt && startAt !== endAt)) {
      setStartAt(dayStr);
      setEndAt(dayStr);
      return;
    }
    if (dayStr < startAt) {
      setStartAt(dayStr);
    } else {
      setEndAt(dayStr);
    }
  };

  const handlePickDoc = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      haptics.success();
      setDocUri(res.assets[0].uri);
    }
  };

  const handleAddExtraAccessory = () => {
    const clean = accessoryName.trim();
    if (!clean) {
      setAccessoryError("Nama aksesori wajib diisi.");
      haptics.error();
      return;
    }
    setAccessoryError(null);
    haptics.success();
    setExtraAccessories((prev) => {
      const idx = prev.findIndex(
        (item) => item.name.toLowerCase() === clean.toLowerCase()
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, qty: item.qty + accessoryQty } : item
        );
      }
      return [...prev, { name: clean, qty: accessoryQty }];
    });
    setAccessoryName("");
    setAccessoryQty(1);
    setAccessoryDialogOpen(false);
  };

  const handleSubmit = async () => {
    setError(null);
    if (!equipmentId || !effectiveUnitId) {
      setError("Pilih model alat dan unit fisik terlebih dahulu.");
      return;
    }
    const accessorySummary =
      extraAccessories.length > 0
        ? `Aksesori tambahan: ${extraAccessories
            .map((a) => `${a.name} (x${a.qty})`)
            .join(", ")}`
        : "";
    const combinedNotes = [accessorySummary, notes.trim()]
      .filter(Boolean)
      .join(" | ");

    setSubmitting(true);
    const res = await createBooking({
      equipmentId,
      unitId: effectiveUnitId,
      startAt,
      endAt,
      guaranteeType,
      externalName: guaranteeType === "external_person" ? externalName : undefined,
      externalPhone: guaranteeType === "external_person" ? externalPhone : undefined,
      docType: guaranteeType === "document" ? docType : undefined,
      docStoragePath:
        guaranteeType === "document"
          ? docUri ?? "guarantee-docs/pending-upload.jpg"
          : undefined,
      notes: combinedNotes || undefined,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      haptics.error();
      setError(res.error ?? "Pengajuan booking gagal.");
      return;
    }
    haptics.success();
    router.replace(`/booking/${res.data.id}`);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Ajukan Sewa"
        subtitle="Validasi jadwal per nomor seri dan pilih skema penjamin"
        showBack
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Unified Single Card for Create Booking */}
        <GlassCard variant="glass" radiusSize="xl" contentClassName="p-5 gap-5">
          {/* 1. Equipment & Unit Selector */}
          <View style={styles.stack}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>1. Pilih Model & Unit Fisik</Text>
              <GlassButton
                label={
                  extraAccessories.length > 0
                    ? `Aksesori (+${extraAccessories.length})`
                    : "Tambah Aksesori"
                }
                variant="accent"
                compact
                onPress={() => {
                  setAccessoryError(null);
                  setAccessoryDialogOpen(true);
                }}
                icon={<Plus size={15} color={colors.accentSoft} strokeWidth={2.2} />}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {equipments.map((eq) => {
                const active = eq.id === equipmentId;
                return (
                  <Pressable
                    key={eq.id}
                    onPress={() => {
                      haptics.light();
                      setEquipmentId(eq.id);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {eq.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.unitList}>
              {eqUnits.map((u) => {
                const active = u.id === effectiveUnitId;
                const ok = isUnitAvailableForRange(u.id, startAt, endAt);
                return (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      haptics.light();
                      setUnitId(u.id);
                    }}
                    style={[styles.unitRow, active && styles.unitRowActive]}
                  >
                    <View style={styles.flex1}>
                      <Text style={styles.unitSerial}>{u.serial_number}</Text>
                      <Text style={styles.unitSub}>
                        QR: {u.qr_code} · Status fisik: {getUnitStatusLabel(u.status)}
                      </Text>
                    </View>
                    <StatusBadge
                      label={ok ? "Tersedia" : "Bentrok"}
                      tone={ok ? "success" : "danger"}
                      showDot
                    />
                  </Pressable>
                );
              })}
            </View>

            {extraAccessories.length > 0 ? (
              <View className="gap-2 pt-2 border-t border-surface/[0.12]">
                <Text className="text-surface/[0.68] text-[12.5px] font-medium">
                  Aksesori Tambahan Dipilih
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {extraAccessories.map((acc) => (
                    <View
                      key={acc.name}
                      className="flex-row items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl bg-accent/[0.14] border border-accentSoft/[0.34]"
                    >
                      <Text className="text-surface text-[12.5px] font-medium">
                        {acc.name} (x{acc.qty})
                      </Text>
                      <Pressable
                        onPress={() => {
                          haptics.light();
                          setExtraAccessories((prev) =>
                            prev.filter((item) => item.name !== acc.name)
                          );
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Hapus ${acc.name}`}
                        className="w-6 h-6 items-center justify-center rounded-full"
                      >
                        <X size={13} color={colors.accentSoft} strokeWidth={2.2} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          {/* 2. Date Range Calendar */}
          <View style={styles.sectionDivider}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>2. Jadwal Sewa ({days} hari)</Text>
              <StatusBadge
                label={unitAvailable ? "Slot Aman" : "Konflik Jadwal"}
                tone={unitAvailable ? "success" : "danger"}
              />
            </View>
            <Text style={styles.mutedText}>
              Ketuk tanggal mulai lalu ketuk tanggal kembali: {startAt} s.d. {endAt}
            </Text>
            <Calendar
              onDayPress={(day) => handleDayPress(day.dateString)}
              markedDates={{
                [startAt]: { selected: true, selectedColor: colors.accent },
                [endAt]: { selected: true, selectedColor: colors.accent },
              }}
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
          </View>

          {/* 3. Guarantee Type Selection */}
          <View style={styles.sectionDivider}>
            <View style={styles.rowHeader}>
              <ShieldCheck size={17} color={colors.accentSoft} strokeWidth={1.85} />
              <Text style={styles.sectionTitle}>3. Metode Penjamin</Text>
            </View>

            {GUARANTEE_OPTIONS.map((opt) => {
              const active = guaranteeType === opt.type;
              return (
                <Pressable
                  key={opt.type}
                  onPress={() => {
                    haptics.light();
                    setGuaranteeType(opt.type);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.guaranteeOpt, active && styles.guaranteeOptActive]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                      {getGuaranteeTypeLabel(opt.type)}
                    </Text>
                    {active ? <Check size={16} color={colors.accentSoft} strokeWidth={2.2} /> : null}
                  </View>
                  <Text style={styles.optHint}>{opt.hint}</Text>
                </Pressable>
              );
            })}

            {guaranteeType === "document" ? (
              <View style={styles.subFields}>
                <GlassInput
                  label="Jenis Dokumen"
                  value={docType}
                  onChangeText={setDocType}
                  placeholder="Contoh: KTP + PO Perusahaan"
                />
                <GlassButton
                  label={docUri ? "Dokumen Terpilih (Ganti)" : "Pilih Foto Dokumen Jaminan"}
                  variant="ghost"
                  compact
                  onPress={handlePickDoc}
                  icon={<Upload size={16} color={colors.textPrimary} strokeWidth={1.9} />}
                />
              </View>
            ) : null}

            {guaranteeType === "external_person" ? (
              <View style={styles.subFields}>
                <GlassInput
                  label="Nama Penjamin Eksternal"
                  value={externalName}
                  onChangeText={setExternalName}
                  placeholder="Nama lengkap produser / penjamin"
                />
                <GlassInput
                  label="Nomor Telepon Penjamin"
                  value={externalPhone}
                  onChangeText={setExternalPhone}
                  keyboardType="phone-pad"
                  placeholder="08xx-xxxx-xxxx"
                />
              </View>
            ) : null}

            <GlassInput
              label="Catatan Produksi (Opsional)"
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Lokasi syuting, kebutuhan baterai ekstra, atau catatan pengambilan"
            />
          </View>

          {/* 4. Cost Estimate Summary */}
          <View style={styles.sectionDivider}>
            <Text style={styles.sectionTitle}>Ringkasan Estimasi Biaya</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.mutedText}>Sewa {days} hari</Text>
              <Text style={styles.priceText}>{formatIDR(estimatedRent)}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.mutedText}>Deposit Jaminan</Text>
              <Text style={styles.priceText}>{formatIDR(estimatedDeposit)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.rowBetween}>
              <Text style={styles.totalLabel}>Total Estimasi</Text>
              <Text style={styles.totalVal}>
                {formatIDR(estimatedRent + estimatedDeposit)}
              </Text>
            </View>
          </View>
        </GlassCard>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <GlassButton
          label="Kirim Pengajuan Sewa"
          onPress={handleSubmit}
          loading={submitting}
          disabled={!unitAvailable}
          fullWidth
        />
      </ScrollView>

      {/* Animate-UI Style Dialog for Adding Extra Accessories */}
      <Dialog
        open={accessoryDialogOpen}
        onOpenChange={(open) => {
          setAccessoryDialogOpen(open);
          if (!open) setAccessoryError(null);
        }}
      >
        <DialogContent from="top" showCloseButton>
          <DialogHeader>
            <DialogTitle>Tambah Aksesori</DialogTitle>
            <DialogDescription>
              Pilih aksesori tambahan atau tulis kebutuhan ekstra agar disiapkan tim QC saat serah-terima.
            </DialogDescription>
          </DialogHeader>

          <View className="gap-3.5">
            {/* Quick-pick accessory chips */}
            <View className="flex-row flex-wrap gap-2">
              {EXTRA_ACCESSORY_SUGGESTIONS.map((item) => {
                const selected =
                  accessoryName.trim().toLowerCase() === item.toLowerCase();
                return (
                  <Pressable
                    key={item}
                    onPress={() => {
                      haptics.light();
                      setAccessoryName(item);
                      setAccessoryError(null);
                    }}
                    className={[
                      "px-3 py-1.5 rounded-xl border active:opacity-75",
                      selected
                        ? "bg-accent/[0.18] border-accentSoft/[0.48]"
                        : "bg-surface/[0.06] border-surface/[0.14]",
                    ].join(" ")}
                  >
                    <Text
                      className={
                        selected
                          ? "text-accentSoft text-[12px] font-semibold"
                          : "text-surface/[0.78] text-[12px] font-medium"
                      }
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <GlassInput
              label="Nama Aksesori"
              value={accessoryName}
              onChangeText={(v) => {
                setAccessoryName(v);
                if (accessoryError) setAccessoryError(null);
              }}
              error={accessoryError ?? undefined}
              placeholder="Contoh: Baterai Ekstra NP-FZ100"
            />

            {/* Quantity Stepper */}
            <View className="flex-row items-center justify-between bg-surface/[0.05] border border-surface/[0.12] rounded-[14px] px-3.5 py-2.5">
              <Text className="text-surface/[0.75] text-[13.5px] font-medium">
                Jumlah Unit
              </Text>
              <View className="flex-row items-center gap-2.5">
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setAccessoryQty((q) => Math.max(1, q - 1));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Kurangi jumlah aksesori"
                  className="w-9 h-9 rounded-xl bg-surface/[0.08] border border-surface/[0.14] items-center justify-center active:opacity-70"
                >
                  <Minus size={15} color={colors.textPrimary} strokeWidth={2} />
                </Pressable>
                <Text className="min-w-[24px] text-center text-surface text-[15px] font-bold">
                  {accessoryQty}
                </Text>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setAccessoryQty((q) => Math.min(10, q + 1));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah jumlah aksesori"
                  className="w-9 h-9 rounded-xl bg-surface/[0.08] border border-surface/[0.14] items-center justify-center active:opacity-70"
                >
                  <Plus size={15} color={colors.textPrimary} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
          </View>

          <DialogFooter>
            <GlassButton
              label="Batal"
              variant="ghost"
              compact
              onPress={() => setAccessoryDialogOpen(false)}
            />
            <GlassButton
              label="Tambahkan"
              variant="primary"
              compact
              onPress={handleAddExtraAccessory}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.md,
  },
  sectionDivider: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  mutedText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  chipRow: {
    gap: spacing.sm,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
    justifyContent: "center",
  },
  chipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextActive: {
    color: colors.accentSoft,
  },
  unitList: {
    gap: spacing.sm,
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  unitRowActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  flex1: {
    flex: 1,
  },
  unitSerial: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  unitSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  guaranteeOpt: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: "rgba(0,0,0,0.38)",
    gap: 4,
  },
  guaranteeOptActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  optTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  optTitleActive: {
    color: colors.accentSoft,
  },
  optHint: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  subFields: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  priceText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: colors.glassBorder,
  },
  totalLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  totalVal: {
    color: colors.accentSoft,
    fontSize: 18,
    fontWeight: "700",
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
    lineHeight: 18,
  },
});
