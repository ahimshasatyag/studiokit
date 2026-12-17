import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  CloudOff,
  LogOut,
  RefreshCw,
  Shield,
  Wrench,
} from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  getInitials,
  getRoleLabel,
} from "@/lib/format";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { UserRole } from "@/types/database";

const ALL_ROLES: UserRole[] = ["owner", "admin", "staff_qc", "renter"];

export default function ProfileScreen() {
  const haptics = useHaptics();
  const { user, isOwner, isDemoMode, canManageInventory, switchDemoRole, logout } = useAuth();
  const { queue, pendingCount, simulatedOffline, setSimulatedOffline, syncOfflineQueue } =
    useOfflineQueue();
  const { onTabBarScroll } = useTabBarCollapse();

  const profiles = useStudioStore((s) => s.profiles);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);
  const updateAdminGuaranteePolicy = useStudioStore((s) => s.updateAdminGuaranteePolicy);

  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  if (!user) return null;

  const adminProfiles = profiles.filter((p) => p.role === "admin");

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    const res = await syncOfflineQueue();
    setSyncing(false);
    if (!res.ok) {
      haptics.error();
      setSyncMessage(res.error ?? "Sinkronisasi gagal.");
      return;
    }
    haptics.success();
    const synced = res.data?.synced ?? 0;
    const failed = res.data?.failed ?? 0;
    setSyncMessage(
      synced === 0 && failed === 0
        ? "Semua data sudah tersinkron."
        : `Tersinkron: ${synced}, gagal: ${failed}.`
    );
  };

  const handleLogout = async () => {
    haptics.medium();
    await logout();
    router.replace("/(auth)/login");
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
    >
      <ScreenHeader title="Profil & Pengaturan" subtitle="Hak akses, penjaminan, dan sinkronisasi offline" />

      <View style={styles.body}>
        {/* Identity Card */}
        <GlassCard variant="glass" radiusSize="xl" contentStyle={styles.identityRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user.full_name)}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.name}>{user.full_name}</Text>
            <Text style={styles.email}>{user.email}</Text>
            <View style={styles.badgeLine}>
              <StatusBadge label={getRoleLabel(user.role)} tone="accent" />
              {user.role === "admin" ? (
                <StatusBadge
                  label={
                    user.can_guarantee
                      ? `Plafon ${formatIDR(user.guarantee_limit)}`
                      : "Penjamin Nonaktif"
                  }
                  tone={user.can_guarantee ? "success" : "neutral"}
                />
              ) : null}
            </View>
          </View>
        </GlassCard>

        {/* Admin guarantee exposure info */}
        {user.role === "admin" ? (
          <GlassCard>
            <View style={styles.cardStack}>
              <Text style={styles.sectionTitle}>Kuota Penjamin Internal Anda</Text>
              <Text style={styles.bodyText}>
                Terpakai aktif: {formatIDR(getAdminActiveExposure(user.id))} dari plafon{" "}
                {formatIDR(user.guarantee_limit)}.
              </Text>
              <Text style={styles.mutedText}>
                Aturan anti self-approval aktif: Anda tidak dapat menyetujui atau menjamin transaksi atas nama akun sendiri.
              </Text>
            </View>
          </GlassCard>
        ) : null}

        {/* Owner-only Admin Guarantee Governance */}
        {isOwner ? (
          <GlassCard>
            <View style={styles.cardStack}>
              <View style={styles.rowHeader}>
                <Shield size={17} color={colors.accentSoft} strokeWidth={1.85} />
                <Text style={styles.sectionTitle}>Plafon Penjamin Internal Admin</Text>
              </View>
              {adminProfiles.map((adm) => {
                const used = getAdminActiveExposure(adm.id);
                return (
                  <View key={adm.id} style={styles.adminPolicyRow}>
                    <View style={styles.flex1}>
                      <Text style={styles.adminName}>{adm.full_name}</Text>
                      <Text style={styles.mutedText}>
                        Terpakai {formatIDR(used)} · Plafon {formatIDR(adm.guarantee_limit)}
                      </Text>
                      <View style={styles.limitBtns}>
                        {[2500000, 5000000, 10000000].map((val) => (
                          <Pressable
                            key={val}
                            onPress={() => {
                              haptics.light();
                              updateAdminGuaranteePolicy(adm.id, adm.can_guarantee, val);
                            }}
                            style={[
                              styles.limitChip,
                              adm.guarantee_limit === val && styles.limitChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.limitText,
                                adm.guarantee_limit === val && styles.limitTextActive,
                              ]}
                            >
                              {val / 1000000} Jt
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                    <Switch
                      value={adm.can_guarantee}
                      onValueChange={(next) => {
                        void updateAdminGuaranteePolicy(adm.id, next, adm.guarantee_limit);
                      }}
                      trackColor={{ false: colors.glassBorder, true: colors.accent }}
                      thumbColor={colors.textPrimary}
                    />
                  </View>
                );
              })}
            </View>
          </GlassCard>
        ) : null}

        {/* Offline QC Queue Panel */}
        <GlassCard>
          <View style={styles.cardStack}>
            <View style={styles.rowBetween}>
              <View style={styles.rowHeader}>
                <CloudOff size={17} color={colors.accentSoft} strokeWidth={1.85} />
                <Text style={styles.sectionTitle}>Antrean Offline QC</Text>
              </View>
              <StatusBadge
                label={pendingCount > 0 ? `${pendingCount} Tertunda` : "Tersinkron"}
                tone={pendingCount > 0 ? "warning" : "success"}
                showDot
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.flex1}>
                <Text style={styles.bodyText}>Simulasi Minim Sinyal (Gudang / Basement)</Text>
                <Text style={styles.mutedText}>
                  Saat aktif, submit QC disimpan lokal dan masuk antrean sinkronisasi.
                </Text>
              </View>
              <Switch
                value={simulatedOffline}
                onValueChange={(val) => {
                  haptics.light();
                  setSimulatedOffline(val);
                }}
                trackColor={{ false: colors.glassBorder, true: colors.accent }}
                thumbColor={colors.textPrimary}
              />
            </View>

            {queue.length > 0 ? (
              <View style={styles.queueList}>
                {queue.map((q) => (
                  <View key={q.id} style={styles.queueRow}>
                    <Text style={styles.queueTitle}>
                      QC {q.type === "checkout" ? "Check-out" : "Check-in"} · Unit {q.unit_id}
                    </Text>
                    <Text style={styles.mutedText}>
                      Waktu perangkat: {q.captured_at_device.slice(0, 16).replace("T", " ")}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {syncMessage ? <Text style={styles.syncInfo}>{syncMessage}</Text> : null}

            <GlassButton
              label="Sinkronkan Antrean Sekarang"
              variant="accent"
              onPress={handleSync}
              loading={syncing}
              icon={<RefreshCw size={16} color={colors.accentSoft} strokeWidth={1.9} />}
              fullWidth
            />
          </View>
        </GlassCard>

        {/* Maintenance shortcut for Owner/Admin */}
        {canManageInventory ? (
          <GlassButton
            label="Kelola Daftar Maintenance Unit"
            variant="ghost"
            onPress={() => router.push("/maintenance")}
            icon={<Wrench size={17} color={colors.textPrimary} strokeWidth={1.85} />}
            fullWidth
          />
        ) : null}

        {/* Demo Mode Role Switcher */}
        {isDemoMode ? (
          <GlassCard>
            <View style={styles.cardStack}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Ganti Peran (Mode Demo Lokal)</Text>
                <StatusBadge label="Demo" tone="neutral" />
              </View>
              <Text style={styles.mutedText}>
                Uji pembatasan akses Owner, Admin, Staff QC, dan Penyewa tanpa keluar aplikasi.
              </Text>
              <View style={styles.roleWrap}>
                {ALL_ROLES.map((role) => {
                  const active = user.role === role;
                  return (
                    <Pressable
                      key={role}
                      onPress={() => {
                        haptics.light();
                        switchDemoRole(role);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      style={[styles.roleBtn, active && styles.roleBtnActive]}
                    >
                      <Text style={[styles.roleText, active && styles.roleTextActive]}>
                        {getRoleLabel(role)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </GlassCard>
        ) : null}

        <GlassButton
          label="Keluar dari Akun"
          variant="danger"
          onPress={handleLogout}
          icon={<LogOut size={17} color={colors.danger} strokeWidth={1.9} />}
          fullWidth
        />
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
    gap: spacing.lg,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.accentSoft,
    fontSize: 19,
    fontWeight: "700",
  },
  flex1: {
    flex: 1,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  email: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  badgeLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  cardStack: {
    gap: spacing.md,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15.5,
    fontWeight: "600",
  },
  bodyText: {
    color: colors.textPrimary,
    fontSize: 13.5,
    lineHeight: 19,
  },
  mutedText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  queueList: {
    gap: spacing.sm,
  },
  queueRow: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderWidth: 1,
    borderColor: colors.glassBorder,
    gap: 2,
  },
  queueTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  syncInfo: {
    color: colors.accentSoft,
    fontSize: 13,
    fontWeight: "500",
  },
  adminPolicyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  adminName: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "600",
  },
  limitBtns: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  limitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
  },
  limitChipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  limitText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  limitTextActive: {
    color: colors.accentSoft,
  },
  roleWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  roleBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassFill,
    justifyContent: "center",
  },
  roleBtnActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  roleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  roleTextActive: {
    color: colors.accentSoft,
  },
});
