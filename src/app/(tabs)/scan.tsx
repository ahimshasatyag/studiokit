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
import { colors } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useHaptics } from "@/hooks/useHaptics";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { equipmentService } from "@/services/equipmentService";
import { getUnitStatusLabel } from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ScanSkeleton } from "@/components/ui/ScreenSkeletons";

const RETICLE_HEIGHT = 200;

export default function ScanScreen() {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { onTabBarScroll } = useTabBarCollapse();
  const [permission, requestPermission] = useCameraPermissions();
  const showSkeleton = useFocusSkeleton();
  const units = useStudioStore((s) => s.units);
  const equipments = useStudioStore((s) => s.equipments);

  const [manualQuery, setManualQuery] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccessFlash, setScanSuccessFlash] = useState(false);
  const [lockedScan, setLockedScan] = useState(false);

  const lineY = useSharedValue(10);

  useEffect(() => {
    if (reducedMotion) return;
    lineY.set(
      withRepeat(
        withSequence(
          withTiming(RETICLE_HEIGHT - 14, {
            duration: 1500,
            easing: motion.easingInOut,
          }),
          withTiming(10, { duration: 1500, easing: motion.easingInOut })
        ),
        -1,
        false
      )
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
      setScanError(
        `Kode "${code}" tidak cocok dengan nomor seri atau QR unit mana pun.`
      );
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

  if (showSkeleton) return <ScanSkeleton />;

  return (
    <ScrollView
      className="flex-1 bg-base"
      contentContainerStyle={{ paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
    >
      <ScreenHeader
        title="Scan QR Unit"
        subtitle="Pindai label QR alat atau cari manual lewat nomor seri"
      />

      <View className="px-5 gap-5">
        {/* Camera Scanner Stage */}
        <View className="h-[260px] rounded-3xl overflow-hidden bg-baseElevated border border-surface/[0.14] items-center justify-center">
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
            <View className="p-5 items-center gap-2">
              <Camera size={28} color={colors.textSecondary} strokeWidth={1.7} />
              <Text className="text-surface text-[15px] font-semibold text-center">
                {Platform.OS === "web"
                  ? "Kamera QR optimal di perangkat iOS / Android"
                  : "Izin kamera diperlukan untuk memindai QR"}
              </Text>
              <Text className="text-surface/[0.68] text-[12.5px] text-center max-w-[270px] leading-[18px]">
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
            className={[
              "absolute w-[210px] rounded-2xl overflow-hidden",
              scanSuccessFlash
                ? "border-[3px] border-accent"
                : "border-[1.5px] border-accentSoft/[0.42]",
            ].join(" ")}
            style={{ height: RETICLE_HEIGHT }}
          >
            {canShowCamera ? (
              <Animated.View
                className="h-[2px] mx-3.5 bg-accentSoft rounded-full"
                style={reticleLineStyle}
              />
            ) : null}
          </View>
        </View>

        {/* Manual Serial Number Fallback */}
        <GlassCard variant="glass" radiusSize="lg">
          <View className="gap-3">
            <Text className="text-surface text-[15.5px] font-semibold">
              Pencarian Nomor Seri Manual
            </Text>
            <GlassInput
              value={manualQuery}
              onChangeText={setManualQuery}
              placeholder="Contoh: SK-FX3-001 atau SN-FX3-24081"
              autoCapitalize="characters"
              leftIcon={
                <Search size={18} color={colors.textSecondary} strokeWidth={1.8} />
              }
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
        <View className="gap-3">
          <Text className="text-surface text-[15.5px] font-semibold">
            Daftar Cepat Unit Fisik
          </Text>
          <View className="gap-2">
            {units.slice(0, 6).map((u) => {
              const eq = equipments.find((e) => e.id === u.equipment_id);
              return (
                <Pressable
                  key={u.id}
                  onPress={() => resolveUnit(u.qr_code)}
                  accessibilityRole="button"
                  accessibilityLabel={`Buka unit ${u.qr_code}`}
                  className="min-h-[58px] flex-row items-center justify-between gap-3 bg-surface/[0.07] border border-surface/[0.14] rounded-[14px] px-3 py-2 active:opacity-75"
                >
                  <View className="flex-1">
                    <Text className="text-accentSoft text-[14px] font-bold">
                      {u.qr_code}
                    </Text>
                    <Text
                      className="text-surface/[0.68] text-[12.5px] mt-0.5"
                      numberOfLines={1}
                    >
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
