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
import { router } from "expo-router";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { KeyRound, Mail, ShieldCheck } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { UserRole } from "@/types/database";

const LOGO_WHITE = require("../../../assets/images/studiokitwhite.png");

const DEMO_ROLES: { role: UserRole; title: string; scope: string }[] = [
  { role: "owner", title: "Owner", scope: "Inventaris penuh, plafon penjamin, laporan" },
  { role: "admin", title: "Admin Studio", scope: "Booking, verifikasi jaminan, penjamin internal" },
  { role: "staff_qc", title: "Staff QC", scope: "Scan QR, checklist QC, foto kondisi" },
  { role: "renter", title: "Penyewa", scope: "Katalog, ajukan sewa, unggah jaminan" },
];

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { loginWithEmail, switchDemoRole, isDemoMode } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    setSubmitting(true);
    const res = await loginWithEmail(email, password);
    setSubmitting(false);
    if (!res.ok) {
      haptics.error();
      setError(res.error ?? "Gagal masuk ke akun.");
      return;
    }
    haptics.success();
    router.replace("/(tabs)");
  };

  const handleDemoEnter = async (role: UserRole) => {
    haptics.light();
    await switchDemoRole(role);
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 20) + 20,
            paddingBottom: Math.max(insets.bottom, 24) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          {/* Shared-element landing slot for studiokitwhite.png from splash.tsx */}
          <View style={styles.logoMark}>
            <Image
              source={LOGO_WHITE}
              style={styles.logoImg}
              contentFit="contain"
              accessibilityLabel="Logo StudioKit"
            />
          </View>
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(220)}
            style={styles.headerCopy}
          >
            <Text style={styles.title}>Masuk ke StudioKit</Text>
            <Text style={styles.subtitle}>
              Kelola jadwal unit fisik, verifikasi penjamin, dan inspeksi QC dalam satu alur.
            </Text>
          </Animated.View>
        </View>

        <Animated.View
          entering={reducedMotion ? undefined : FadeInDown.delay(70).duration(240)}
        >
          <GlassCard variant="glass" radiusSize="xl">
          <View style={styles.formStack}>
            <GlassInput
              label="Email Akun"
              value={email}
              onChangeText={setEmail}
              placeholder="nama@studio.id"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              leftIcon={<Mail size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            <GlassInput
              label="Kata Sandi"
              value={password}
              onChangeText={setPassword}
              placeholder="Masukkan kata sandi"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              leftIcon={<KeyRound size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            {error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <GlassButton
              label="Masuk"
              onPress={handleLogin}
              loading={submitting}
              fullWidth
            />

            <Pressable
              onPress={() => router.push("/(auth)/register")}
              accessibilityRole="button"
              style={styles.linkRow}
            >
              <Text style={styles.linkMuted}>Belum punya akun penyewa? </Text>
              <Text style={styles.linkAccent}>Daftar sekarang</Text>
            </Pressable>
          </View>
        </GlassCard>
        </Animated.View>

        {isDemoMode ? (
          <View style={styles.demoSection}>
            <View style={styles.demoHeader}>
              <View style={styles.demoTitleRow}>
                <ShieldCheck size={16} color={colors.accentSoft} strokeWidth={1.8} />
                <Text style={styles.demoHeading}>Akses Cepat Mode Demo Lokal</Text>
              </View>
              <StatusBadge label="Tanpa Env Supabase" tone="accent" />
            </View>
            <Text style={styles.demoNote}>
              Pilih peran untuk menguji alur lengkap secara lokal. Konfigurasi .env Supabase akan otomatis menggantikan mode demo ini.
            </Text>

            <View style={styles.roleGrid}>
              {DEMO_ROLES.map((item) => (
                <GlassCard
                  key={item.role}
                  onPress={() => handleDemoEnter(item.role)}
                  radiusSize="md"
                  contentStyle={styles.roleCardContent}
                  accessibilityLabel={`Masuk sebagai ${item.title}`}
                >
                  <Text style={styles.roleTitle}>{item.title}</Text>
                  <Text style={styles.roleScope}>{item.scope}</Text>
                </GlassCard>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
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
    gap: spacing.xxl,
  },
  header: {
    gap: spacing.md,
  },
  headerCopy: {
    gap: spacing.xs,
  },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  logoImg: {
    width: "100%",
    height: "100%",
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14.5,
    lineHeight: 21,
  },
  formStack: {
    gap: spacing.lg,
  },
  errorBanner: {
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
  linkRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  linkMuted: {
    color: colors.textSecondary,
    fontSize: 13.5,
  },
  linkAccent: {
    color: colors.accentSoft,
    fontSize: 13.5,
    fontWeight: "600",
  },
  demoSection: {
    gap: spacing.md,
  },
  demoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  demoTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  demoHeading: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  demoNote: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  roleGrid: {
    gap: spacing.sm,
  },
  roleCardContent: {
    padding: spacing.md,
    gap: 3,
  },
  roleTitle: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "600",
  },
  roleScope: {
    color: colors.textSecondary,
    fontSize: 12.5,
  },
});
