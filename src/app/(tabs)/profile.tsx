import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  CloudOff,
  Contrast,
  Globe,
  Info,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  User,
  Wrench,
} from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  getInitials,
  getRoleLabel,
} from "@/lib/format";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProfileSkeleton } from "@/components/ui/ScreenSkeletons";
import type { UserRole } from "@/types/database";

const ALL_ROLES: UserRole[] = ["owner", "admin", "staff_qc", "renter"];

type ExpandableKey =
  | "profile"
  | "security"
  | "roles"
  | "offline"
  | "about"
  | null;

interface SettingRowProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress: () => void;
  expanded?: boolean;
  danger?: boolean;
  showDivider?: boolean;
}

function SettingRow({
  icon,
  label,
  value,
  onPress,
  expanded,
  danger = false,
  showDivider = true,
}: SettingRowProps) {
  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={
          expanded !== undefined ? { expanded } : undefined
        }
        className="min-h-[54px] flex-row items-center justify-between px-4 py-3 active:bg-surface/[0.06]"
      >
        <View className="flex-row items-center gap-3.5 flex-1 pr-2">
          <View className="w-6 items-center justify-center">{icon}</View>
          <Text
            className={
              danger
                ? "text-danger text-[15px] font-medium"
                : "text-surface text-[15px] font-medium"
            }
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>

        <View className="flex-row items-center gap-2 shrink-0">
          {value ? (
            <Text className="text-surface/[0.52] text-[13.5px]" numberOfLines={1}>
              {value}
            </Text>
          ) : null}
          {expanded !== undefined ? (
            expanded ? (
              <ChevronDown size={17} color={colors.accentSoft} strokeWidth={1.9} />
            ) : (
              <ChevronRight size={17} color={colors.textMuted} strokeWidth={1.9} />
            )
          ) : (
            <ChevronRight
              size={17}
              color={danger ? colors.danger : colors.textMuted}
              strokeWidth={1.9}
            />
          )}
        </View>
      </Pressable>
      {showDivider ? (
        <View className="h-[1px] bg-surface/[0.08] ml-[54px] mr-4" />
      ) : null}
    </View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { user, isOwner, isDemoMode, canManageInventory, switchDemoRole, logout } =
    useAuth();
  const showSkeleton = useFocusSkeleton();
  const { queue, pendingCount, simulatedOffline, setSimulatedOffline, syncOfflineQueue } =
    useOfflineQueue();
  const { onTabBarScroll } = useTabBarCollapse();

  const profiles = useStudioStore((s) => s.profiles);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);
  const updateAdminGuaranteePolicy = useStudioStore(
    (s) => s.updateAdminGuaranteePolicy
  );

  const [openSection, setOpenSection] = useState<ExpandableKey>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  if (showSkeleton || !user) return <ProfileSkeleton />;

  const adminProfiles = profiles.filter((p) => p.role === "admin");

  const toggleSection = (key: Exclude<ExpandableKey, null>) => {
    haptics.light();
    setOpenSection((prev) => (prev === key ? null : key));
  };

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

  const securityRightValue =
    user.role === "admin"
      ? user.can_guarantee
        ? formatIDR(user.guarantee_limit)
        : "Nonaktif"
      : user.role === "owner"
        ? "Penuh"
        : "RLS Aktif";

  return (
    <ScrollView
      className="flex-1 bg-base"
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 16) + 12,
        paddingHorizontal: 20,
        paddingBottom: 124,
        gap: 20,
      }}
      showsVerticalScrollIndicator={false}
      onScroll={onTabBarScroll}
      scrollEventThrottle={16}
    >
      {/* Top Profile Identity Card (reference layout) */}
      <View className="flex-row items-center gap-4 bg-surface/[0.07] border border-surface/[0.14] rounded-2xl p-4">
        <View className="w-14 h-14 rounded-full bg-accent/[0.18] border border-accentSoft/[0.45] items-center justify-center">
          <Text className="text-accentSoft text-[18px] font-bold">
            {getInitials(user.full_name)}
          </Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-surface text-[18px] font-bold" numberOfLines={1}>
            {user.full_name}
          </Text>
          <Text className="text-surface/[0.62] text-[13.5px]" numberOfLines={1}>
            {user.email}
          </Text>
          <View className="flex-row items-center gap-2 mt-1.5">
            <StatusBadge label={getRoleLabel(user.role)} tone="accent" />
            {isDemoMode ? <StatusBadge label="Demo Lokal" tone="neutral" /> : null}
          </View>
        </View>
      </View>

      {/* Section 1: Akun */}
      <View className="gap-2">
        <Text className="text-surface/[0.54] text-[13px] font-medium px-1">
          Akun
        </Text>
        <View className="bg-surface/[0.07] border border-surface/[0.14] rounded-2xl overflow-hidden">
          <SettingRow
            icon={<User size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Kelola Profil"
            value={getRoleLabel(user.role)}
            expanded={openSection === "profile"}
            onPress={() => toggleSection("profile")}
          />
          {openSection === "profile" ? (
            <View className="px-4 py-3.5 bg-black/35 border-b border-surface/[0.08] gap-1.5">
              <Text className="text-surface/[0.68] text-[12.5px]">
                Nama: <Text className="text-surface font-semibold">{user.full_name}</Text>
              </Text>
              <Text className="text-surface/[0.68] text-[12.5px]">
                Telepon: <Text className="text-surface font-semibold">{user.phone || "-"}</Text>
              </Text>
              <Text className="text-surface/[0.68] text-[12.5px]">
                Peran Aktif: <Text className="text-accentSoft font-semibold">{getRoleLabel(user.role)}</Text>
              </Text>
            </View>
          ) : null}

          <SettingRow
            icon={<Lock size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Keamanan & Plafon Penjamin"
            value={securityRightValue}
            expanded={openSection === "security"}
            onPress={() => toggleSection("security")}
          />
          {openSection === "security" ? (
            <View className="px-4 py-3.5 bg-black/35 border-b border-surface/[0.08] gap-3">
              {isOwner ? (
                <>
                  <Text className="text-surface text-[13.5px] font-semibold">
                    Atur Plafon Penjamin Internal Admin
                  </Text>
                  {adminProfiles.map((adm) => {
                    const used = getAdminActiveExposure(adm.id);
                    return (
                      <View
                        key={adm.id}
                        className="flex-row items-start justify-between gap-3 pt-2 border-t border-surface/[0.08]"
                      >
                        <View className="flex-1 gap-1.5">
                          <Text className="text-surface text-[14px] font-semibold">
                            {adm.full_name}
                          </Text>
                          <Text className="text-surface/[0.62] text-[12px]">
                            Terpakai {formatIDR(used)} · Plafon{" "}
                            {formatIDR(adm.guarantee_limit)}
                          </Text>
                          <View className="flex-row gap-2 mt-1">
                            {[2500000, 5000000, 10000000].map((val) => {
                              const active = adm.guarantee_limit === val;
                              return (
                                <Pressable
                                  key={val}
                                  onPress={() => {
                                    haptics.light();
                                    void updateAdminGuaranteePolicy(
                                      adm.id,
                                      adm.can_guarantee,
                                      val
                                    );
                                  }}
                                  className={[
                                    "px-2.5 py-1.5 rounded-lg border",
                                    active
                                      ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                                      : "bg-surface/[0.07] border-surface/[0.14]",
                                  ].join(" ")}
                                >
                                  <Text
                                    className={
                                      active
                                        ? "text-accentSoft text-[12px] font-semibold"
                                        : "text-surface/[0.68] text-[12px] font-medium"
                                    }
                                  >
                                    {val / 1000000} Jt
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <Switch
                          value={adm.can_guarantee}
                          onValueChange={(next) => {
                            void updateAdminGuaranteePolicy(
                              adm.id,
                              next,
                              adm.guarantee_limit
                            );
                          }}
                          trackColor={{
                            false: colors.glassBorder,
                            true: colors.accent,
                          }}
                          thumbColor={colors.textPrimary}
                        />
                      </View>
                    );
                  })}
                </>
              ) : user.role === "admin" ? (
                <View className="gap-1">
                  <Text className="text-surface text-[13.5px] font-medium">
                    Terpakai aktif: {formatIDR(getAdminActiveExposure(user.id))} dari{" "}
                    {formatIDR(user.guarantee_limit)}.
                  </Text>
                  <Text className="text-surface/[0.62] text-[12.5px]">
                    Anti self-approval aktif: Admin dilarang menyetujui atau menjamin transaksi sendiri.
                  </Text>
                </View>
              ) : (
                <Text className="text-surface/[0.68] text-[12.5px] leading-[18px]">
                  Akses data dilindungi Supabase Row Level Security sesuai peran{" "}
                  {getRoleLabel(user.role)}.
                </Text>
              )}
            </View>
          ) : null}

          <SettingRow
            icon={<Calendar size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Transaksi & Jadwal Sewa"
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/bookings");
            }}
            showDivider={isDemoMode}
          />

          {isDemoMode ? (
            <>
              <SettingRow
                icon={<Shield size={19} color={colors.accentSoft} strokeWidth={1.8} />}
                label="Ganti Peran (Mode Demo)"
                value={getRoleLabel(user.role)}
                expanded={openSection === "roles"}
                onPress={() => toggleSection("roles")}
                showDivider={false}
              />
              {openSection === "roles" ? (
                <View className="px-4 py-3.5 bg-black/35 border-t border-surface/[0.08] gap-2.5">
                  <Text className="text-surface/[0.62] text-[12px]">
                    Pilih peran untuk menguji batasan akses tanpa keluar aplikasi:
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {ALL_ROLES.map((role) => {
                      const active = user.role === role;
                      return (
                        <Pressable
                          key={role}
                          onPress={() => {
                            haptics.light();
                            void switchDemoRole(role);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          className={[
                            "min-h-[38px] px-3.5 rounded-[12px] border justify-center",
                            active
                              ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                              : "bg-surface/[0.07] border-surface/[0.14]",
                          ].join(" ")}
                        >
                          <Text
                            className={
                              active
                                ? "text-accentSoft text-[13px] font-semibold"
                                : "text-surface/[0.72] text-[13px] font-medium"
                            }
                          >
                            {getRoleLabel(role)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      </View>

      {/* Section 2: Preferensi & Operasional */}
      <View className="gap-2">
        <Text className="text-surface/[0.54] text-[13px] font-medium px-1">
          Preferensi
        </Text>
        <View className="bg-surface/[0.07] border border-surface/[0.14] rounded-2xl overflow-hidden">
          <SettingRow
            icon={<CloudOff size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Antrean Offline QC"
            value={pendingCount > 0 ? `${pendingCount} Tertunda` : "Tersinkron"}
            expanded={openSection === "offline"}
            onPress={() => toggleSection("offline")}
          />
          {openSection === "offline" ? (
            <View className="px-4 py-3.5 bg-black/35 border-b border-surface/[0.08] gap-3">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-surface text-[13.5px] font-medium">
                    Simulasi Minim Sinyal (Gudang)
                  </Text>
                  <Text className="text-surface/[0.6] text-[12px] mt-0.5">
                    Submit QC akan disimpan ke antrean lokal terlebih dahulu.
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
                <View className="gap-2">
                  {queue.map((q) => (
                    <View
                      key={q.id}
                      className="p-3 rounded-xl bg-surface/[0.05] border border-surface/[0.1]"
                    >
                      <Text className="text-surface text-[13px] font-semibold">
                        QC {q.type === "checkout" ? "Check-out" : "Check-in"} ·{" "}
                        {q.unit_id}
                      </Text>
                      <Text className="text-surface/[0.6] text-[12px] mt-0.5">
                        Waktu perangkat:{" "}
                        {q.captured_at_device.slice(0, 16).replace("T", " ")}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {syncMessage ? (
                <Text className="text-accentSoft text-[12.5px] font-medium">
                  {syncMessage}
                </Text>
              ) : null}

              <GlassButton
                label="Sinkronkan Antrean Sekarang"
                variant="accent"
                compact
                loading={syncing}
                onPress={handleSync}
                icon={
                  <RefreshCw size={15} color={colors.accentSoft} strokeWidth={1.9} />
                }
                fullWidth
              />
            </View>
          ) : null}

          {canManageInventory ? (
            <SettingRow
              icon={<Wrench size={19} color={colors.textSecondary} strokeWidth={1.8} />}
              label="Maintenance Unit"
              onPress={() => {
                haptics.light();
                router.push("/maintenance");
              }}
            />
          ) : null}

          <SettingRow
            icon={<Contrast size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Tema Tampilan"
            value="Japandi Dark"
            onPress={() => toggleSection("about")}
          />

          <SettingRow
            icon={<Globe size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Bahasa"
            value="Indonesia"
            onPress={() => toggleSection("about")}
            showDivider={false}
          />
        </View>
      </View>

      {/* Section 3: Dukungan & Sesi */}
      <View className="gap-2">
        <Text className="text-surface/[0.54] text-[13px] font-medium px-1">
          Dukungan
        </Text>
        <View className="bg-surface/[0.07] border border-surface/[0.14] rounded-2xl overflow-hidden">
          <SettingRow
            icon={<Info size={19} color={colors.textSecondary} strokeWidth={1.8} />}
            label="Tentang StudioKit"
            value="v1.0.0"
            expanded={openSection === "about"}
            onPress={() => toggleSection("about")}
          />
          {openSection === "about" ? (
            <View className="px-4 py-3.5 bg-black/35 border-b border-surface/[0.08] gap-1">
              <Text className="text-surface text-[13.5px] font-semibold">
                StudioKit · Katalog Sewa, Penjamin & QC Digital
              </Text>
              <Text className="text-surface/[0.62] text-[12.5px] leading-[18px]">
                Koneksi aktif:{" "}
                {isDemoMode
                  ? "Mode Demo Lokal (isi .env Supabase untuk produksi)"
                  : "Supabase Live"}
                . Tema gelap Japandi dikunci agar foto alat tetap akurat di ruang studio.
              </Text>
            </View>
          ) : null}

          <SettingRow
            icon={<LogOut size={19} color={colors.danger} strokeWidth={1.9} />}
            label="Keluar dari Akun"
            danger
            onPress={handleLogout}
            showDivider={false}
          />
        </View>
      </View>
    </ScrollView>
  );
}
