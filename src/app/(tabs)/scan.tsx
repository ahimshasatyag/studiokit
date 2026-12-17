import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Camera, QrCode, Search } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { equipmentService } from "@/services/equipmentService";
import { getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";

const RETICLE_HEIGHT = 200;

export default function ScanScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { onTabBarScroll } = useTabBarCollapse();
  const [permission, requestPermission] = useCameraPermissions();
  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);

  const [manualQuery, setManualQuery] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccessFlash, setScanSuccessFlash] = useState(false);
  const [lockedScan, setLockedScan] = useState(false);

  const lineY = useSharedValue(10);

  useEffect(() => {
    if (reducedMotion) return;
    lineY.value = withRepeat(
      withSequence(
        withTiming(RETICLE_HEIGHT - 14, { duration: 1500, easing: motion.easingInOut }),
        withTiming(10, { duration: 1500, easing: motion.easingInOut })
      ),
      -1,
      false
    );
  }, [lineY, reducedMotion]);

  const reticleLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lineY.value }],
  }));

  const resolveUnit = (code: string) => {
    setScanError(null);
    const unit = equipmentService.findUnitByCodeOrSerial(code);
    if (!unit) {
      haptics.error();
      setScanError(`Kode "${code}" tidak cocok dengan nomor seri atau QR unit mana pun.`);
      return;
    }

    haptics.success();
    setScanSuccessFlash(true);
    setLockedScan(true);
    setTimeout(() => {
      setScanSuccessFlash(false);
      setLockedScan(false);
      router.push(`/unit/${unit.id}`);
    }, 260);
  };

  const canShowCamera = Platform.OS !== "web" && permission?.granted;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
    >
      <ScreenHeader
        title="Scan QR Unit"
        subtitle="Pindai label QR alat atau cari manual lewat nomor seri"
      />

      <View style={styles.body}>
        {/* Camera Scanner Stage */}
        <View style={styles.scannerBox}>
          {canShowCamera ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr", "code128"] }}
              onBarcodeScanned={({ data }) => {
                if (!lockedScan && data) {
                  resolveUnit(data);
                }
              }}
            />
          ) : (
            <View style={styles.cameraFallback}>
              <Camera size={28} color={colors.textSecondary} strokeWidth={1.7} />
              <Text style={styles.cameraFallbackTitle}>
                {Platform.OS === "web"
                  ? "Kamera QR optimal di perangkat iOS / Android"
                  : "Izin kamera diperlukan untuk memindai QR"}
              </Text>
              <Text style={styles.cameraFallbackSub}>
                Anda tetap dapat mencari unit menggunakan nomor seri manual di bawah ini.
              </Text>
              {Platform.OS !== "web" ? (
                <GlassButton
                  label="Izinkan Kamera"
                  onPress={() => requestPermission()}
                  compact
                />
              ) : null}
            </View>
          )}

          {/* Animated Reticle Frame */}
          <View
            pointerEvents="none"
            style={[
              styles.reticleFrame,
              scanSuccessFlash && styles.reticleSuccess,
            ]}
          >
            {canShowCamera ? (
              <Animated.View style={[styles.scanLine, reticleLineStyle]} />
            ) : null}
          </View>
        </View>

        {/* Manual Serial Number Fallback (PRD Acceptance Criterion #5) */}
        <GlassCard variant="glass" radiusSize="lg">
          <View style={styles.manualStack}>
            <Text style={styles.sectionTitle}>Pencarian Nomor Seri Manual</Text>
            <GlassInput
              value={manualQuery}
              onChangeText={setManualQuery}
              placeholder="Contoh: SK-FX3-001 atau SN-FX3-24081"
              autoCapitalize="characters"
              leftIcon={<Search size={18} color={colors.textSecondary} strokeWidth={1.8} />}
              error={scanError ?? undefined}
            />
            <GlassButton
              label="Buka Detail & QC Unit"
              onPress={() => resolveUnit(manualQuery)}
              icon={<QrCode size={18} color={colors.accentInk} strokeWidth={2} />}
              fullWidth
            />
          </View>
        </GlassCard>

        {/* Quick unit picker list for fast warehouse lookup */}
        <View style={styles.quickBlock}>
          <Text style={styles.sectionTitle}>Daftar Cepat Unit Fisik</Text>
          <View style={styles.quickList}>
            {units.slice(0, 6).map((u) => {
              const eq = equipments.find((e) => e.id === u.equipment_id);
              return (
                <Pressable
                  key={u.id}
                  onPress={() => resolveUnit(u.qr_code)}
                  accessibilityRole="button"
                  accessibilityLabel={`Buka unit ${u.qr_code}`}
                  style={({ pressed }) => [styles.unitRow, pressed && styles.pressed]}
                >
                  <View style={styles.flex1}>
                    <Text style={styles.unitCode}>{u.qr_code}</Text>
                    <Text style={styles.unitMeta} numberOfLines={1}>
                      {eq?.name ?? "Unit"} · {u.serial_number}
                    </Text>
                  </View>
                  <StatusBadge
                    label={getUnitStatusLabel(u.status)}
                    tone={
                      u.status === "available"
                        ? "success"
                        : u.status === "rented"
                          ? "accent"
                          : "danger"
                    }
                    showDot
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  content: {
    paddingBottom: 120,
  },
  body: {
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
  },
  scannerBox: {
    height: 260,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.baseElevated,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraFallback: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  cameraFallbackTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  cameraFallbackSub: {
    color: colors.textSecondary,
    fontSize: 12.5,
    textAlign: "center",
    maxWidth: 270,
    lineHeight: 18,
  },
  reticleFrame: {
    position: "absolute",
    width: 210,
    height: RETICLE_HEIGHT,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    overflow: "hidden",
  },
  reticleSuccess: {
    borderColor: colors.accent,
    borderWidth: 3,
  },
  scanLine: {
    height: 2,
    marginHorizontal: 14,
    backgroundColor: colors.accentSoft,
    borderRadius: 2,
  },
  manualStack: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  quickBlock: {
    gap: spacing.md,
  },
  quickList: {
    gap: spacing.sm,
  },
  unitRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.78,
  },
  flex1: {
    flex: 1,
  },
  unitCode: {
    color: colors.accentSoft,
    fontSize: 14,
    fontWeight: "700",
  },
  unitMeta: {
    color: colors.textSecondary,
    fontSize: 12.5,
    marginTop: 2,
  },
});
