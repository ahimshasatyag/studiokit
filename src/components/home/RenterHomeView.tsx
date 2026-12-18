import React, { useMemo, useState } from "react";
import {
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Aperture,
  Camera,
  ChevronRight,
  Clock,
  LayoutGrid,
  MapPin,
  Mic,
  Search,
  Sun,
  Video,
  X,
} from "lucide-react-native";
import { Bell } from "@/components/animate-ui/icons/bell";
import { colors } from "@/theme/colors";
import Animated, { FadeInDown, FadeOutUp, useReducedMotion } from "react-native-reanimated";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useNotifications } from "@/hooks/useNotifications";
import { useStudioStore } from "@/store/useStudioStore";
import {
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
  getInitials,
} from "@/lib/format";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";

const HERO_BG = require("../../../assets/images/bg.jpeg");
const HERO_HEIGHT = 324;

const PROMO_BANNERS = [
  {
    id: "banner-1",
    source: require("../../../assets/images/carousel.jpeg"),
    label: "Katalog Sewa Alat Produksi StudioKit",
  },
  {
    id: "banner-2",
    source: require("../../../assets/images/carousel2.jpeg"),
    label: "Standar Baru Sewa Alat Produksi & QC Digital",
  },
  {
    id: "banner-3",
    source: require("../../../assets/images/carousel3.jpeg"),
    label: "Produksi Lebih Aman Tanpa Drama Alat",
  },
];

type IconComp = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

const CATEGORY_ICONS: Record<string, IconComp> = {
  all: LayoutGrid,
  camera: Camera,
  lens: Aperture,
  lighting: Sun,
  audio: Mic,
  grip: Video,
};

export function RenterHomeView() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user } = useAuth();
  const { onTabBarScroll } = useTabBarCollapse();
  const { unreadCount } = useNotifications();

  const categories = useStudioStore((s) => s.categories);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const bookings = useStudioStore((s) => s.bookings);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [promoIndex, setPromoIndex] = useState(0);
  const [bellRingCount, setBellRingCount] = useState(0);

  const screenWidth = Dimensions.get("window").width;
  const promoWidth = screenWidth - 40; // matches px-5 (20px * 2)
  const promoHeight = Math.round((promoWidth * 9) / 16);

  const handlePromoScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const nextIdx = Math.round(x / Math.max(promoWidth, 1));
    if (nextIdx !== promoIndex && nextIdx >= 0 && nextIdx < PROMO_BANNERS.length) {
      setPromoIndex(nextIdx);
    }
  };

  const availableUnitsCount = useMemo(
    () => units.filter((u) => u.status === "available").length,
    [units]
  );

  const myBookings = useMemo(() => {
    if (!user) return [];
    return bookings.filter((b) => b.renter_id === user.id);
  }, [bookings, user]);

  const activeBooking = useMemo(
    () =>
      myBookings.find((b) =>
        ["active", "approved", "pending"].includes(b.status)
      ) ?? null,
    [myBookings]
  );

  const isSearching = searchQuery.trim().length > 0;

  const filteredEquipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipments.filter((eq) => {
      if (!eq.is_active) return false;
      // When searching, search across ALL catalog items regardless of category chip
      if (!q && selectedCategory !== "all" && eq.category_id !== selectedCategory) {
        return false;
      }
      if (!q) return true;

      const catName =
        categories.find((c) => c.id === eq.category_id)?.name.toLowerCase() ?? "";
      const eqUnits = units.filter((u) => u.equipment_id === eq.id);

      return (
        eq.name.toLowerCase().includes(q) ||
        eq.brand.toLowerCase().includes(q) ||
        catName.includes(q) ||
        Object.values(eq.specs).some((v) => v.toLowerCase().includes(q)) ||
        eq.kit_templates.some((k) => k.item_name.toLowerCase().includes(q)) ||
        eqUnits.some(
          (u) =>
            u.serial_number.toLowerCase().includes(q) ||
            u.qr_code.toLowerCase().includes(q)
        )
      );
    });
  }, [equipments, categories, units, searchQuery, selectedCategory]);

  const displayedEquipments = useMemo(() => {
    if (isSearching) {
      return filteredEquipments;
    }
    const countsByEq = new Map<string, number>();
    for (const b of bookings) {
      for (const item of b.items) {
        countsByEq.set(
          item.equipment_id,
          (countsByEq.get(item.equipment_id) ?? 0) + 1
        );
      }
    }
    return [...filteredEquipments]
      .sort(
        (a, b) => (countsByEq.get(b.id) ?? 0) - (countsByEq.get(a.id) ?? 0)
      )
      .slice(0, 3);
  }, [isSearching, filteredEquipments, bookings]);

  const getUnitCounts = (equipmentId: string) => {
    const eqUnits = units.filter(
      (u) => u.equipment_id === equipmentId && u.status !== "retired"
    );
    const available = eqUnits.filter((u) => u.status === "available").length;
    return { available, total: eqUnits.length };
  };

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name ?? "Alat";

  if (!user) return null;

  return (
    <View className="flex-1 bg-base">
      <ScrollView
        className="flex-1 bg-base"
        contentContainerStyle={{ paddingBottom: 124 }}
        showsVerticalScrollIndicator={false}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
      >
      {/* Full-bleed Rounded Hero Banner using local assets/images/bg.jpeg */}
      <View
        className="w-full overflow-hidden rounded-b-[28px] bg-baseElevated border-b border-surface/[0.14]"
        style={{ height: HERO_HEIGHT }}
      >
        <Image
          source={HERO_BG}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={180}
          accessibilityLabel="Studio produksi StudioKit"
        />

        {/* Balanced dark scrim: keeps tungsten studio photo rich while ensuring WCAG AA contrast */}
        <View
          pointerEvents="none"
          className="absolute inset-0 bg-black/[0.34]"
        />
        <View
          pointerEvents="none"
          className="absolute left-0 right-0 bottom-0 h-44 bg-black/[0.58]"
        />

        {/* Hero caption anchored above search bar */}
        <View
          pointerEvents="none"
          className="absolute left-5 right-5 bottom-[82px] gap-1"
        >
          <StatusBadge
            label={`${availableUnitsCount} Unit Siap Sewa`}
            tone="accent"
            showDot
          />
          <Text
            className="text-surface text-[22px] font-bold tracking-[-0.3px] mt-1"
            numberOfLines={1}
          >
            Alat Produksi Siap Pakai
          </Text>
          <Text className="text-surface/[0.78] text-[13px]" numberOfLines={1}>
            Kamera cinema, lensa, lighting & audio dengan QC terverifikasi
          </Text>
        </View>

        {/* Floating Top Overlay Bar: Avatar | Location | Notification */}
        <View
          pointerEvents="box-none"
          className="absolute left-5 right-5 flex-row items-center justify-between"
          style={{ top: Math.max(insets.top, 14) + 6 }}
        >
          <Pressable
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/profile");
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka profil akun"
            className="w-11 h-11 rounded-full bg-black/65 border border-surface/30 items-center justify-center active:opacity-75"
          >
            <Text className="text-surface text-[14px] font-bold">
              {getInitials(user.full_name)}
            </Text>
          </Pressable>

          <View className="items-center px-3 py-1.5 rounded-full bg-black/50 border border-surface/[0.14]">
            <Text className="text-surface/[0.72] text-[11px] font-medium">
              Lokasi Studio
            </Text>
            <View className="flex-row items-center gap-1 mt-0.5">
              <MapPin size={13} color={colors.accentSoft} strokeWidth={2.1} />
              <Text className="text-surface text-[13px] font-semibold">
                StudioKit · Jakarta Selatan
              </Text>
            </View>
          </View>

          <Pressable
            onPressIn={() => setBellRingCount((c) => c + 1)}
            onPress={() => {
              haptics.light();
              router.push("/notifications" as never);
            }}
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount > 0
                ? `Buka notifikasi, ${unreadCount} belum dibaca`
                : "Buka halaman notifikasi"
            }
            className="w-11 h-11 rounded-full bg-black/65 border border-surface/30 items-center justify-center active:opacity-75"
          >
            <Bell
              size={19}
              color={colors.textPrimary}
              strokeWidth={1.9}
              animateOnHover
              animate={unreadCount > 0}
              triggerKey={bellRingCount}
            />
            {unreadCount > 0 ? (
              <View className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-accent items-center justify-center">
                <Text className="text-accentInk text-[10px] font-bold">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Floating Pill Search Bar anchored at bottom of Hero Banner */}
        <View className="absolute left-4 right-4 bottom-4">
          <View className="h-[48px] rounded-full overflow-hidden border border-surface/25 bg-[#121212]/[0.86] flex-row items-center px-4 gap-2.5">
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={36}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Search size={18} color={colors.textSecondary} strokeWidth={1.9} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari kamera, lensa, lighting..."
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accentSoft}
              cursorColor={colors.accentSoft}
              returnKeyType="search"
              className="flex-1 text-surface text-[14.5px] py-1"
            />
            {searchQuery ? (
              <Pressable
                onPress={() => setSearchQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
                className="w-8 h-8 items-center justify-center"
              >
                <X size={16} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {/* Main Content below Hero Banner */}
      <View className="px-5 pt-6 gap-6">
        {/* Categories Section: 6 items in 2 rows (3 columns x 2 rows), last item "Semua" opens All Categories screen */}
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-surface text-[18px] font-bold tracking-[-0.2px]">
              Kategori
            </Text>
            <Pressable
              onPress={() => {
                haptics.light();
                router.push("/categories" as never);
              }}
              accessibilityRole="button"
              className="min-h-[36px] justify-center active:opacity-70"
            >
              <Text className="text-accentSoft text-[13.5px] font-semibold">
                Lihat Semua
              </Text>
            </Pressable>
          </View>

          <View className="gap-2.5">
            {[0, 3].map((rowStart) => {
              const gridItems = [
                ...categories.slice(0, 5),
                { id: "__all_categories__", name: "Semua", slug: "all" },
              ];
              const rowItems = gridItems.slice(rowStart, rowStart + 3);

              return (
                <View key={rowStart} className="flex-row gap-2.5">
                  {rowItems.map((cat) => {
                    const isAllLink = cat.id === "__all_categories__";
                    const active = !isAllLink && selectedCategory === cat.id;
                    const Icon = CATEGORY_ICONS[cat.slug] ?? Camera;

                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          haptics.light();
                          if (isAllLink) {
                            router.push("/categories" as never);
                            return;
                          }
                          setSelectedCategory((prev) =>
                            prev === cat.id ? "all" : cat.id
                          );
                        }}
                        accessibilityRole={isAllLink ? "button" : "tab"}
                        accessibilityState={
                          isAllLink ? undefined : { selected: active }
                        }
                        accessibilityLabel={
                          isAllLink
                            ? "Buka halaman semua kategori"
                            : `Filter kategori ${cat.name}`
                        }
                        className={[
                          "flex-1 px-2 py-3 rounded-2xl border items-center gap-2 active:opacity-75",
                          active
                            ? "bg-accent/[0.16] border-accentSoft/[0.45]"
                            : isAllLink
                              ? "bg-surface/[0.09] border-accentSoft/[0.28]"
                              : "bg-surface/[0.07] border-surface/[0.14]",
                        ].join(" ")}
                      >
                        <View
                          className={[
                            "w-10 h-10 rounded-xl items-center justify-center",
                            active
                              ? "bg-accent"
                              : isAllLink
                                ? "bg-accent/[0.18]"
                                : "bg-surface/[0.08]",
                          ].join(" ")}
                        >
                          <Icon
                            size={19}
                            strokeWidth={1.9}
                            color={
                              active
                                ? colors.accentInk
                                : isAllLink
                                  ? colors.accentSoft
                                  : colors.textPrimary
                            }
                          />
                        </View>
                        <Text
                          className={
                            active || isAllLink
                              ? "text-accentSoft text-[12px] font-semibold"
                              : "text-surface/[0.78] text-[12px] font-medium"
                          }
                          numberOfLines={1}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>

        {/* Promo Banner Carousel (16:9 exact fit for carousel.jpeg, carousel2.jpeg, carousel3.jpeg) */}
        <View className="gap-2.5">
          <View className="rounded-2xl overflow-hidden border border-surface/[0.14] bg-baseElevated">
            <FlatList
              data={PROMO_BANNERS}
              keyExtractor={(item) => item.id}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handlePromoScroll}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    haptics.light();
                    router.push("/(tabs)/catalog");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={{ width: promoWidth, height: promoHeight }}
                  className="active:opacity-90"
                >
                  <Image
                    source={item.source}
                    style={{ width: promoWidth, height: promoHeight }}
                    contentFit="cover"
                    transition={180}
                  />
                </Pressable>
              )}
            />
          </View>

          <View className="flex-row items-center justify-center gap-1.5">
            {PROMO_BANNERS.map((banner, idx) => {
              const active = idx === promoIndex;
              return (
                <View
                  key={banner.id}
                  className={
                    active
                      ? "w-5 h-1.5 rounded-full bg-accentSoft"
                      : "w-1.5 h-1.5 rounded-full bg-surface/30"
                  }
                />
              );
            })}
          </View>
        </View>

        {/* Active Rental Section (only when renter has an ongoing/pending booking) */}
        {activeBooking ? (
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-surface text-[18px] font-bold tracking-[-0.2px]">
                Sewa Berjalan
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push("/(tabs)/bookings");
                }}
                accessibilityRole="button"
                className="min-h-[36px] justify-center active:opacity-70"
              >
                <Text className="text-accentSoft text-[13.5px] font-semibold">
                  Lihat Semua
                </Text>
              </Pressable>
            </View>

            <GlassCard
              onPress={() => router.push(`/booking/${activeBooking.id}`)}
              variant="elevated"
              accessibilityLabel={`Buka status sewa ${activeBooking.booking_code}`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1">
                  <Text className="text-surface/[0.68] text-[12px] font-medium">
                    Kode Booking · {activeBooking.booking_code}
                  </Text>
                  <View className="flex-row items-center gap-1.5 mt-1">
                    <Clock size={13} color={colors.accentSoft} strokeWidth={1.9} />
                    <Text className="text-surface text-[13.5px] font-semibold">
                      {formatShortDate(activeBooking.start_at)} s.d.{" "}
                      {formatShortDate(activeBooking.end_at)}
                    </Text>
                  </View>
                </View>
                <StatusBadge
                  label={getBookingStatusLabel(activeBooking.status)}
                  tone={activeBooking.status === "active" ? "accent" : "warning"}
                  showDot
                />
              </View>
              <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-surface/[0.12]">
                <GuaranteeBadge
                  guarantee={activeBooking.guarantee}
                  viewerRole={user.role}
                  compact
                />
                <View className="flex-row items-center gap-1">
                  <Text className="text-accentSoft text-[12.5px] font-semibold">
                    Detail
                  </Text>
                  <ChevronRight
                    size={15}
                    color={colors.accentSoft}
                    strokeWidth={2}
                  />
                </View>
              </View>
            </GlassCard>
          </View>
        ) : null}

        {/* Popular Equipment List (Top 3) or Full Catalog Search Results */}
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-surface text-[18px] font-bold tracking-[-0.2px]">
              {isSearching
                ? `Hasil Pencarian (${displayedEquipments.length})`
                : "Sewa Terpopuler"}
            </Text>
            <Pressable
              onPress={() => {
                haptics.light();
                if (isSearching) {
                  setSearchQuery("");
                  return;
                }
                router.push("/(tabs)/catalog");
              }}
              accessibilityRole="button"
              className="min-h-[36px] justify-center active:opacity-70"
            >
              <Text className="text-accentSoft text-[13.5px] font-semibold">
                {isSearching ? "Reset" : "Lihat Semua"}
              </Text>
            </Pressable>
          </View>

          {displayedEquipments.length === 0 ? (
            <EmptyState
              preset="search"
              title="Alat tidak ditemukan"
              description={`Tidak ada hasil katalog untuk "${searchQuery.trim() || "filter ini"}". Coba kata kunci nama alat, merek, kategori, atau nomor seri.`}
              actionLabel="Reset Pencarian"
              onAction={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
            />
          ) : (
            <View className="gap-3">
              {displayedEquipments.map((item) => {
                const counts = getUnitCounts(item.id);
                return (
                  <GlassCard
                    key={item.id}
                    onPress={() => router.push(`/equipment/${item.id}`)}
                    contentClassName="flex-row gap-3.5 p-3"
                    accessibilityLabel={`${item.name}, ${formatIDR(item.daily_rate)} per hari`}
                  >
                    <View className="w-[88px] h-[88px] rounded-[14px] overflow-hidden bg-baseElevated border border-surface/[0.14]">
                      {item.thumbnail_url ? (
                        <Image
                          source={{ uri: item.thumbnail_url }}
                          style={{ width: 88, height: 88 }}
                          contentFit="cover"
                          transition={160}
                        />
                      ) : (
                        <View className="flex-1 items-center justify-center">
                          <Camera
                            size={22}
                            color={colors.textMuted}
                            strokeWidth={1.7}
                          />
                        </View>
                      )}
                    </View>

                    <View className="flex-1 justify-between py-0.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text
                          className="text-surface/[0.68] text-[12px] font-medium"
                          numberOfLines={1}
                        >
                          {item.brand}
                        </Text>
                        <StatusBadge
                          label={
                            counts.available > 0
                              ? `${counts.available}/${counts.total} Siap`
                              : "Penuh"
                          }
                          tone={counts.available > 0 ? "success" : "warning"}
                          showDot
                        />
                      </View>

                      <Text
                        className="text-surface text-[15.5px] font-semibold"
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      <View className="flex-row items-baseline justify-between">
                        <View className="flex-row items-baseline gap-1">
                          <Text className="text-accentSoft text-[15px] font-bold">
                            {formatIDR(item.daily_rate)}
                          </Text>
                          <Text className="text-surface/[0.62] text-[12px]">
                            / hari
                          </Text>
                        </View>
                        <Text className="text-surface/[0.5] text-[11.5px]">
                          {item.kit_templates.length} kit
                        </Text>
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          )}
        </View>
      </View>
      </ScrollView>

      {/* Floating Search Results Dropdown Overlay (does not push page content down) */}
      {isSearching ? (
        <>
          <Pressable
            onPress={() => setSearchQuery("")}
            accessibilityLabel="Tutup hasil pencarian"
            style={[StyleSheet.absoluteFill, { top: HERO_HEIGHT }]}
            className="z-20"
          />
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(160)}
            exiting={reducedMotion ? undefined : FadeOutUp.duration(120)}
            className="absolute left-4 right-4 rounded-2xl overflow-hidden border border-surface/[0.18] bg-[#141416] z-30"
            style={{ top: HERO_HEIGHT - 8 }}
          >
            <View className="flex-row items-center justify-between px-4 py-2.5 border-b border-surface/[0.1]">
              <Text className="text-surface/[0.72] text-[12px] font-semibold">
                Hasil Katalog ({filteredEquipments.length})
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  setSearchQuery("");
                }}
                accessibilityRole="button"
                className="active:opacity-70"
              >
                <Text className="text-accentSoft text-[12px] font-semibold">
                  Tutup
                </Text>
              </Pressable>
            </View>

            {filteredEquipments.length === 0 ? (
              <View className="p-3">
                <EmptyState
                  preset="search"
                  title="Alat tidak ditemukan"
                  description={`Tidak ada data katalog untuk "${searchQuery.trim()}".`}
                  actionLabel="Reset Pencarian"
                  onAction={() => setSearchQuery("")}
                />
              </View>
            ) : (
              <ScrollView
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 300 }}
              >
                {filteredEquipments.map((item, idx) => {
                  const counts = getUnitCounts(item.id);
                  const isLast = idx === filteredEquipments.length - 1;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        haptics.light();
                        setSearchQuery("");
                        router.push(`/equipment/${item.id}`);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Buka ${item.name}`}
                      className={[
                        "flex-row items-center gap-3 px-3.5 py-2.5 active:bg-surface/[0.08]",
                        !isLast ? "border-b border-surface/[0.08]" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <View className="w-11 h-11 rounded-xl overflow-hidden bg-baseElevated border border-surface/[0.14]">
                        {item.thumbnail_url ? (
                          <Image
                            source={{ uri: item.thumbnail_url }}
                            style={{ width: 44, height: 44 }}
                            contentFit="cover"
                          />
                        ) : (
                          <View className="flex-1 items-center justify-center">
                            <Camera
                              size={18}
                              color={colors.textMuted}
                              strokeWidth={1.7}
                            />
                          </View>
                        )}
                      </View>

                      <View className="flex-1 gap-0.5">
                        <Text
                          className="text-surface text-[14px] font-semibold"
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                        <Text
                          className="text-surface/[0.6] text-[12px]"
                          numberOfLines={1}
                        >
                          {item.brand} · {getCategoryName(item.category_id)} ·{" "}
                          <Text className="text-accentSoft font-semibold">
                            {formatIDR(item.daily_rate)}/hari
                          </Text>
                        </Text>
                      </View>

                      <StatusBadge
                        label={
                          counts.available > 0
                            ? `${counts.available} Siap`
                            : "Penuh"
                        }
                        tone={counts.available > 0 ? "success" : "warning"}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}
