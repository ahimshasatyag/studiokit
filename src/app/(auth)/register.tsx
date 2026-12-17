import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyRound, Mail, Phone, User } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { registerAccount } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    setError(null);
    setSubmitting(true);
    const res = await registerAccount({ fullName, email, phone, password });
    setSubmitting(false);
    if (!res.ok) {
      haptics.error();
      setError(res.error ?? "Pendaftaran gagal.");
      return;
    }
    haptics.success();
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Daftar Penyewa"
        subtitle="Buat akun untuk mengajukan sewa alat produksi"
        showBack
      />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 24) + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <GlassCard variant="glass" radiusSize="xl">
          <View style={styles.formStack}>
            <GlassInput
              label="Nama Lengkap"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nama lengkap sesuai identitas"
              autoComplete="name"
              leftIcon={<User size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            <GlassInput
              label="Nomor WhatsApp / Telepon"
              value={phone}
              onChangeText={setPhone}
              placeholder="08xx-xxxx-xxxx"
              keyboardType="phone-pad"
              autoComplete="tel"
              leftIcon={<Phone size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            <GlassInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="nama@domain.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              leftIcon={<Mail size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            <GlassInput
              label="Kata Sandi"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimal 6 karakter"
              secureTextEntry
              autoComplete="new-password"
              leftIcon={<KeyRound size={18} color={colors.textSecondary} strokeWidth={1.8} />}
            />

            {error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <GlassButton
              label="Buat Akun Penyewa"
              onPress={handleRegister}
              loading={submitting}
              fullWidth
            />
          </View>
        </GlassCard>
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
    paddingTop: spacing.md,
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
});
