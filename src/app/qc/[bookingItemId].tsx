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
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Camera, CloudOff, ImagePlus, Lock } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useHaptics } from "@/hooks/useHaptics";
import { useStudioStore } from "@/store/useStudioStore";
import { compressQcPhoto } from "@/lib/imageCompressor";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StateView } from "@/components/ui/StateView";
import { FormScreenSkeleton } from "@/components/ui/ScreenSkeletons";
import {
  ChecklistItemRow,
  type ChecklistDraftItem,
} from "@/components/qc/ChecklistItemRow";
import type { OverallCondition, QcType } from "@/types/database";

const OVERALL_OPTIONS: { value: OverallCondition; label: string }[] = [
  { value: "good", label: "Baik & Lengkap" },
  { value: "minor_issue", label: "Catatan Minor" },
  { value: "damaged", label: "Rusak / Masuk Servis" },
];

export default function QcInspectionScreen() {
  const { bookingItemId, type } = useLocalSearchParams<{
    bookingItemId: string;
    type?: string;
  }>();
  const qcType: QcType = type === "checkin" ? "checkin" : "checkout";

  const haptics = useHaptics();
  const { user, canInspectQc } = useAuth();
  const showSkeleton = useFocusSkeleton();
  const { simulatedOffline } = useOfflineQueue();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const submitQcInspection = useStudioStore((s) => s.submitQcInspection);

  const booking = bookings.find((b) =>
    b.items.some((i) => i.id === bookingItemId)
  );
  const bookingItem = booking?.items.find((i) => i.id === bookingItemId);
  const equipment = equipments.find((e) => e.id === bookingItem?.equipment_id);
  const unit = units.find((u) => u.id === bookingItem?.unit_id);

  const initialChecklist = useMemo<ChecklistDraftItem[]>(() => {
    if (!equipment) return [];
    return equipment.kit_templates.map((kt) => ({
      item_name_snapshot: kt.item_name,
      expected_qty: kt.qty_default,
      actual_qty: kt.qty_default,
      condition: "ok",
      is_critical: kt.is_critical,
      note: "",
    }));
  }, [equipment]);

  const [checklist, setChecklist] = useState<ChecklistDraftItem[]>(initialChecklist);
  const [overallCondition, setOverallCondition] = useState<OverallCondition>("good");
  const [photos, setPhotos] = useState<{ storage_path: string; angle_label: string }[]>([]);
  const [signatureText, setSignatureText] = useState(booking?.renter_name ?? "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (showSkeleton) return <FormScreenSkeleton />;

  if (!canInspectQc || !booking || !bookingItem || !equipment || !unit || !user) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Inspeksi QC Digital" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Item QC tidak tersedia"
            description="Pastikan Anda masuk sebagai Staff QC/Admin/Owner dan memilih unit yang memiliki jadwal aktif."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </View>
      </View>
    );
  }

  const checkoutLocked =
    qcType === "checkout" && booking.guarantee.status !== "verified";

  const addPhoto = async (source: "camera" | "library") => {
    const angleLabels = ["Tampak Depan & Body", "Mount / Sensor", "Kelengkapan Kit"];
    const angleLabel = angleLabels[photos.length % angleLabels.length];

    const pickerResult =
      source === "camera" && Platform.OS !== "web"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });

    if (pickerResult.canceled || !pickerResult.assets[0]?.uri) return;

    const compressed = await compressQcPhoto(pickerResult.assets[0].uri);
    haptics.success();
    setPhotos((prev) => [
      ...prev,
      { storage_path: compressed.uri, angle_label: angleLabel },
    ]);
  };

  const handleSubmit = async (forceOffline = false) => {
    setError(null);
    setSubmitting(true);
    const res = await submitQcInspection({
      bookingItemId: bookingItem.id,
      unitId: unit.id,
      type: qcType,
      overallCondition,
      signatureText,
      notes,
      checklist: checklist.map((c) => ({
        item_name_snapshot: c.item_name_snapshot,
        expected_qty: c.expected_qty,
        actual_qty: c.actual_qty,
        condition: c.condition,
        note: c.note.trim() || null,
      })),
      photos:
        photos.length > 0
          ? photos
          : equipment.thumbnail_url
            ? [{ storage_path: equipment.thumbnail_url, angle_label: "Referensi Unit" }]
            : [],
      forceOffline,
    });
    setSubmitting(false);

    if (!res.ok) {
      haptics.error();
      setError(res.error ?? "Gagal menyimpan inspeksi QC.");
      return;
    }

    haptics.success();
    router.replace(`/booking/${booking.id}`);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={qcType === "checkout" ? "QC Check-out Unit" : "QC Check-in Kembali"}
        subtitle={`${equipment.name} · ${unit.serial_number}`}
        showBack
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {simulatedOffline ? (
          <View style={styles.offlineNotice}>
            <CloudOff size={16} color={colors.accentSoft} strokeWidth={1.9} />
            <Text style={styles.offlineText}>
              Simulasi Offline aktif. Inspeksi akan masuk antrean lokal dan tersinkron saat koneksi stabil.
            </Text>
          </View>
        ) : null}

        {checkoutLocked ? (
          <GlassCard>
            <View style={styles.lockRow}>
              <Lock size={20} color={colors.danger} strokeWidth={1.9} />
              <View style={styles.flex1}>
                <Text style={styles.lockTitle}>Check-out Terkunci (Gatekeeping)</Text>
                <Text style={styles.lockDesc}>
                  Status jaminan booking {booking.booking_code} belum Terverifikasi. Minta Admin/Owner memverifikasi jaminan terlebih dahulu.
                </Text>
              </View>
            </View>
          </GlassCard>
        ) : null}

        {/* 1. Accessory Checklist */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>1. Checklist Kelengkapan Aksesori</Text>
            <StatusBadge label={`${checklist.length} item`} tone="neutral" />
          </View>
          <View style={styles.stackSm}>
            {checklist.map((item, idx) => (
              <ChecklistItemRow
                key={`${item.item_name_snapshot}-${idx}`}
                item={item}
                onChange={(next) =>
                  setChecklist((prev) => prev.map((row, i) => (i === idx ? next : row)))
                }
              />
            ))}
          </View>
        </View>

        {/* 2. Overall Physical Condition */}
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.sectionTitle}>2. Kondisi Keseluruhan Unit</Text>
            <View style={styles.condRow}>
              {OVERALL_OPTIONS.map((opt) => {
                const active = overallCondition === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptics.light();
                      setOverallCondition(opt.value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={[styles.condChip, active && styles.condChipActive]}
                  >
                    <Text style={[styles.condText, active && styles.condTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </GlassCard>

        {/* 3. Compressed Photo Evidence */}
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.sectionTitle}>
              3. Dokumentasi Foto ({photos.length} terkompresi)
            </Text>
            <View style={styles.btnRow}>
              <GlassButton
                label="Ambil Kamera"
                variant="accent"
                compact
                style={styles.flex1}
                icon={<Camera size={16} color={colors.accentSoft} strokeWidth={1.9} />}
                onPress={() => addPhoto("camera")}
              />
              <GlassButton
                label="Pilih Galeri"
                variant="ghost"
                compact
                style={styles.flex1}
                icon={<ImagePlus size={16} color={colors.textPrimary} strokeWidth={1.9} />}
                onPress={() => addPhoto("library")}
              />
            </View>

            {photos.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
                {photos.map((p, idx) => (
                  <View key={`${p.storage_path}-${idx}`} style={styles.photoItem}>
                    <Image
                      source={{ uri: p.storage_path }}
                      style={styles.photoThumb}
                      contentFit="cover"
                    />
                    <Text style={styles.photoCaption} numberOfLines={1}>
                      {p.angle_label}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={styles.mutedText}>
                Foto otomatis dikompresi (maks lebar 1440px JPEG) sebelum diunggah ke bucket qc-evidence.
              </Text>
            )}
          </View>
        </GlassCard>

        {/* 4. Signature & Notes */}
        <GlassCard>
          <View style={styles.stack}>
            <Text style={styles.sectionTitle}>4. Konfirmasi & Tanda Tangan Penerima</Text>
            <GlassInput
              label="Nama Lengkap Penerima / Penyerah"
              value={signatureText}
              onChangeText={setSignatureText}
              placeholder="Ketik nama penerima sebagai tanda tangan digital"
            />
            <GlassInput
              label="Catatan Inspeksi (Opsional)"
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Catat goresan, kondisi baterai, atau temuan kerusakan"
            />
          </View>
        </GlassCard>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.submitStack}>
          <GlassButton
            label={
              simulatedOffline
                ? "Simpan ke Antrean Offline QC"
                : qcType === "checkout"
                  ? "Konfirmasi Check-out Unit"
                  : "Konfirmasi Check-in & Update Status Unit"
            }
            disabled={checkoutLocked}
            loading={submitting}
            onPress={() => handleSubmit(false)}
            fullWidth
          />
          {!simulatedOffline ? (
            <GlassButton
              label="Simpan Offline (Tanpa Unggah Dulu)"
              variant="ghost"
              disabled={checkoutLocked}
              compact
              onPress={() => handleSubmit(true)}
              icon={<CloudOff size={15} color={colors.textPrimary} strokeWidth={1.85} />}
              fullWidth
            />
          ) : null}
        </View>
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
  offlineNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningTint,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  offlineText: {
    flex: 1,
    color: colors.accentSoft,
    fontSize: 12.5,
    lineHeight: 18,
  },
  lockRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  flex1: {
    flex: 1,
  },
  lockTitle: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: "700",
  },
  lockDesc: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  stack: {
    gap: spacing.md,
  },
  stackSm: {
    gap: spacing.sm,
  },
  condRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  condChip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
    justifyContent: "center",
  },
  condChipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  condText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  condTextActive: {
    color: colors.accentSoft,
  },
  btnRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  photoRow: {
    gap: spacing.sm,
  },
  photoItem: {
    width: 112,
    gap: 4,
  },
  photoThumb: {
    width: 112,
    height: 84,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  photoCaption: {
    color: colors.textSecondary,
    fontSize: 11.5,
  },
  mutedText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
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
  submitStack: {
    gap: spacing.sm,
  },
});
