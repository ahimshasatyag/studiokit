import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Aperture } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { motion } from "@/theme/motion";
import { useStudioStore } from "@/store/useStudioStore";

export default function SplashRoute() {
  const hydrated = useStudioStore((s) => s.hydrated);
  const sessionUser = useStudioStore((s) => s.sessionUser);
  const offlineCount = useStudioStore((s) => s.offlineQueue.length);
  const reducedMotion = useReducedMotion();

  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const scale = useSharedValue(reducedMotion ? 1 : 0.96);

  useEffect(() => {
    if (!reducedMotion) {
      opacity.value = withTiming(1, { duration: 360, easing: motion.easingOut });
      scale.value = withSpring(1, motion.spring);
    }
  }, [opacity, scale, reducedMotion]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      if (sessionUser) {
        router.replace("/(tabs)");
      } else {
        router.replace("/(auth)/login");
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [hydrated, sessionUser]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.brandBlock, logoStyle]}>
        <View style={styles.markBox}>
          <Aperture size={30} color={colors.accentSoft} strokeWidth={1.7} />
        </View>
        <Text style={styles.wordmark}>StudioKit</Text>
        <Text style={styles.caption}>
          Katalog Sewa, Sistem Penjamin & QC Digital
        </Text>
      </Animated.View>

      <View style={styles.footer}>
        <Text style={styles.statusText}>
          {!hydrated
            ? "Memeriksa sesi dan penyimpanan lokal..."
            : offlineCount > 0
              ? `${offlineCount} antrean QC lokal terdeteksi`
              : "Siap digunakan"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.base,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
  },
  brandBlock: {
    alignItems: "center",
    gap: spacing.md,
  },
  markBox: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  caption: {
    color: colors.textSecondary,
    fontSize: 13.5,
    textAlign: "center",
  },
  footer: {
    position: "absolute",
    bottom: 52,
    alignItems: "center",
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 12.5,
  },
});
