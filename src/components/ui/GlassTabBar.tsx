import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";
import { useStudioStore } from "@/store/useStudioStore";
import { colors, spacing } from "@/theme/colors";
import type { UserRole } from "@/types/database";
import { BlurView } from "expo-blur";
import {
  GlassContainer,
  GlassView,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { router, type Tabs } from "expo-router";
import {
  Camera,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  LayoutGrid,
  Package,
  Plus,
  QrCode,
  User,
  Wrench,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

type IconComp = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

interface RoleNavConfig {
  pillRoutes: string[];
  labels: Record<string, string>;
  icons: Record<string, IconComp>;
  orb:
  | { kind: "tab"; routeName: "scan"; label: string; icon: IconComp; highlight?: boolean }
  | { kind: "push"; href: "/maintenance" | "/booking/create"; label: string; icon: IconComp; highlight?: boolean };
}

const ROLE_NAV_CONFIG: Record<UserRole, RoleNavConfig> = {
  owner: {
    pillRoutes: ["index", "inventory", "transactions", "profile"],
    labels: {
      index: "Beranda",
      inventory: "Inventaris",
      transactions: "Transaksi",
      profile: "Profil",
    },
    icons: {
      index: LayoutGrid,
      inventory: Package,
      transactions: ClipboardList,
      profile: User,
    },
    orb: {
      kind: "push",
      href: "/maintenance",
      label: "Maintenance Unit",
      icon: Wrench,
    },
  },
  admin: {
    pillRoutes: ["index", "admin-catalog", "admin-bookings", "profile"],
    labels: {
      index: "Beranda",
      "admin-catalog": "Katalog",
      "admin-bookings": "Booking",
      profile: "Profil",
    },
    icons: {
      index: LayoutGrid,
      "admin-catalog": Camera,
      "admin-bookings": ClipboardList,
      profile: User,
    },
    orb: {
      kind: "tab",
      routeName: "scan",
      label: "Scan QR Unit",
      icon: QrCode,
    },
  },
  staff_qc: {
    pillRoutes: ["index", "qc-queue", "profile"],
    labels: {
      index: "Beranda",
      "qc-queue": "Antrean QC",
      profile: "Profil",
    },
    icons: {
      index: LayoutGrid,
      "qc-queue": ClipboardCheck,
      profile: User,
    },
    orb: {
      kind: "tab",
      routeName: "scan",
      label: "Scan QR Unit",
      icon: QrCode,
      highlight: true,
    },
  },
  renter: {
    pillRoutes: ["index", "catalog", "bookings", "profile"],
    labels: {
      index: "Beranda",
      catalog: "Katalog",
      bookings: "Sewa",
      profile: "Profil",
    },
    icons: {
      index: LayoutGrid,
      catalog: Camera,
      bookings: ClipboardList,
      profile: User,
    },
    orb: {
      kind: "push",
      href: "/booking/create",
      label: "Ajukan Sewa Baru",
      icon: Plus,
      highlight: true,
    },
  },
};

const SUPPORTS_LIQUID_GLASS = Platform.OS === "ios" && isLiquidGlassAvailable();
const ROW_PADDING = 5;

const LIQUID_SPRING = {
  damping: 20,
  stiffness: 230,
  mass: 0.78,
};

interface LiquidSurfaceProps {
  children: React.ReactNode;
  className?: string;
  nativeStyle?: ViewStyle;
  interactive?: boolean;
  tintColor?: string;
  glassStyle?: "regular" | "clear";
}

function LiquidSurface({
  children,
  className = "",
  nativeStyle,
  interactive = true,
  tintColor = "rgba(24, 24, 26, 0.44)",
  glassStyle = "regular",
}: LiquidSurfaceProps) {
  if (SUPPORTS_LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={interactive}
        colorScheme="dark"
        tintColor={tintColor}
        style={[styles.liquidNative, nativeStyle]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      className={`bg-[#141416]/[0.94] border border-white/[0.18] overflow-hidden ${className}`}
      style={nativeStyle}
    >
      {Platform.OS === "ios" ? (
        <BlurView intensity={64} tint="dark" style={StyleSheet.absoluteFill} />
      ) : null}
      {/* Refractive top specular highlight & warm subtle bottom rim */}
      <View
        pointerEvents="none"
        className="absolute top-0 left-5 right-5 h-[1px] bg-white/[0.28]"
      />
      <View
        pointerEvents="none"
        className="absolute bottom-0 left-6 right-6 h-[1px] bg-accentSoft/[0.14]"
      />
      {children}
    </View>
  );
}

export function GlassTabBar({
  state,
  emitter,
  navigateToTab,
  insets: tabInsets,
}: TabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { user } = useAuth();
  const { collapsed, expand } = useTabBarCollapse();
  const openMaintenanceCount = useStudioStore(
    (s) => s.maintenanceLogs.filter((m) => m.status !== "resolved").length
  );

  const role: UserRole = user?.role ?? "renter";
  const config = ROLE_NAV_CONFIG[role];

  const bottomInset = Math.max(tabInsets?.bottom ?? safeInsets.bottom, spacing.md);
  const activeRoute = state.routes[state.index];

  const navRoutes = useMemo(
    () =>
      config.pillRoutes
        .map((name) => state.routes.find((r) => r.name === name))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [config.pillRoutes, state.routes]
  );

  const orbRouteName =
    config.orb.kind === "tab" ? config.orb.routeName : null;

  const orbTabRoute = orbRouteName
    ? state.routes.find((r) => r.name === orbRouteName)
    : undefined;

  const isOrbActive = Boolean(orbRouteName && activeRoute?.name === orbRouteName);

  const activeNavIndex = navRoutes.findIndex((r) => r.key === activeRoute?.key);

  const [rowWidth, setRowWidth] = useState(0);

  const bubbleX = useSharedValue(0);
  const bubbleScaleX = useSharedValue(1);
  const bubbleOpacity = useSharedValue(activeNavIndex >= 0 ? 1 : 0);
  const collapseProgress = useSharedValue(0);
  const orbPressScale = useSharedValue(1);

  const itemWidth =
    rowWidth > 0 && navRoutes.length > 0
      ? (rowWidth - ROW_PADDING * 2) / navRoutes.length
      : 0;

  // Auto-expand smoothly when switching tab or role
  useEffect(() => {
    expand();
  }, [state.index, role, expand]);

  // Slide liquid glass active bubble smoothly between tabs
  useEffect(() => {
    if (itemWidth <= 0) return;

    if (activeNavIndex < 0) {
      bubbleOpacity.set(withTiming(0, { duration: 150 }));
      return;
    }

    const targetX = activeNavIndex * itemWidth;
    bubbleOpacity.set(withTiming(1, { duration: 160 }));

    if (reducedMotion) {
      bubbleX.set(targetX);
      bubbleScaleX.set(1);
      return;
    }

    bubbleX.set(withSpring(targetX, LIQUID_SPRING));
    bubbleScaleX.set(
      withSequence(
        withTiming(1.1, { duration: 105, easing: Easing.out(Easing.quad) }),
        withSpring(1, LIQUID_SPRING)
      )
    );
  }, [
    activeNavIndex,
    itemWidth,
    navRoutes.length,
    reducedMotion,
    bubbleX,
    bubbleScaleX,
    bubbleOpacity,
  ]);

  useEffect(() => {
    if (reducedMotion) {
      collapseProgress.set(collapsed ? 1 : 0);
      return;
    }
    collapseProgress.set(
      withSpring(collapsed ? 1 : 0, {
        damping: 24,
        stiffness: 200,
        mass: 0.85,
      })
    );
  }, [collapsed, collapseProgress, reducedMotion]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - rowWidth) > 1) {
      setRowWidth(w);
      if (activeNavIndex >= 0 && navRoutes.length > 0) {
        const wItem = (w - ROW_PADDING * 2) / navRoutes.length;
        bubbleX.set(activeNavIndex * wItem);
      }
    }
  };

  const dockAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: collapseProgress.value * 4 }],
  }));

  const activeBubbleStyle = useAnimatedStyle(() => ({
    opacity: bubbleOpacity.value,
    width: Math.max(itemWidth - 2, 0),
    transform: [
      { translateX: bubbleX.value + 1 },
      { scaleX: bubbleScaleX.value },
    ],
  }));

  const orbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: orbPressScale.value * (1 - collapseProgress.value * 0.06) },
    ],
  }));

  const handleSelectRoute = (routeKey: string, isFocused: boolean) => {
    haptics.light();
    const event = emitter.emit({
      type: "tabPress",
      target: routeKey,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigateToTab(routeKey);
    }
  };

  const handleLongPressRoute = (routeKey: string) => {
    emitter.emit({
      type: "tabLongPress",
      target: routeKey,
    });
  };

  const handleOrbPress = () => {
    if (config.orb.kind === "tab") {
      if (orbTabRoute) {
        handleSelectRoute(orbTabRoute.key, isOrbActive);
      }
      return;
    }
    haptics.light();
    router.push(config.orb.href);
  };

  const activeName = activeRoute?.name ?? "index";
  const ActiveIcon =
    config.icons[activeName] ??
    (activeName === "scan" ? QrCode : LayoutGrid);
  const activeTitle =
    config.labels[activeName] ??
    (activeName === "scan" ? "Scan QR" : "Beranda");

  const OrbIcon = config.orb.icon;
  const showOrbHighlight = isOrbActive || Boolean(config.orb.highlight);
  const showMaintenanceBadge =
    role === "owner" &&
    config.orb.kind === "push" &&
    config.orb.href === "/maintenance" &&
    openMaintenanceCount > 0;

  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(24).stiffness(210).mass(0.85);

  const dockContent = (
    <Animated.View
      layout={layoutTransition}
      className={`w-full flex-row items-center gap-2.5 ${collapsed ? "justify-center" : "justify-between"
        }`}
      style={dockAnimatedStyle}
    >
      {/* Main Role-Aware Collapsing Liquid Glass Pill */}
      <Animated.View
        layout={layoutTransition}
        className={collapsed ? "flex-none" : "flex-1"}
      >
        <LiquidSurface
          className={
            collapsed
              ? "rounded-[32px] min-h-[50px] px-2 py-[5px]"
              : "rounded-[32px] min-h-[62px]"
          }
          nativeStyle={collapsed ? styles.pillCollapsed : styles.pillExpanded}
        >
          {collapsed ? (
            <Animated.View
              key="collapsed-pill"
              entering={reducedMotion ? undefined : FadeIn.duration(180)}
              exiting={reducedMotion ? undefined : FadeOut.duration(120)}
            >
              <Pressable
                onPress={() => {
                  haptics.light();
                  expand();
                }}
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
                accessibilityLabel={`Buka navigasi tab, sedang di ${activeTitle}`}
                className="min-h-[40px] flex-row items-center gap-2.5 pl-1 pr-2.5 active:opacity-75"
              >
                <View className="w-[34px] h-[34px] rounded-full bg-white/[0.12] border border-white/[0.16] items-center justify-center">
                  <ActiveIcon
                    size={18}
                    color={colors.accentSoft}
                    strokeWidth={2}
                  />
                </View>
                <Text
                  className="text-surface text-[14px] font-semibold tracking-[-0.1px]"
                  numberOfLines={1}
                >
                  {activeTitle}
                </Text>
                <ChevronUp
                  size={16}
                  color={colors.textSecondary}
                  strokeWidth={2}
                />
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View
              key={`expanded-pill-${role}`}
              entering={reducedMotion ? undefined : FadeIn.duration(180)}
              exiting={reducedMotion ? undefined : FadeOut.duration(120)}
              onLayout={onRowLayout}
              className="flex-row items-center relative"
              style={{ padding: ROW_PADDING }}
              accessibilityRole="tablist"
            >
              {/* Sliding Liquid Glass Active Bubble */}
              {itemWidth > 0 ? (
                <Animated.View
                  pointerEvents="none"
                  className="absolute top-[5px] bottom-[5px] left-[5px] rounded-[26px] bg-white/[0.14] border border-white/[0.22] overflow-hidden"
                  style={activeBubbleStyle}
                >
                  <View className="absolute top-0 left-3 right-3 h-[1px] bg-white/[0.42]" />
                  <View className="absolute bottom-1 self-center w-4 h-[2.5px] rounded-full bg-accentSoft" />
                </Animated.View>
              ) : null}

              {navRoutes.map((route) => {
                const isFocused = activeRoute?.key === route.key;
                const label = config.labels[route.name] ?? route.name;
                const IconComponent = config.icons[route.name] ?? LayoutGrid;

                return (
                  <Pressable
                    key={route.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={label}
                    onPress={() => handleSelectRoute(route.key, isFocused)}
                    onLongPress={() => handleLongPressRoute(route.key)}
                    className="flex-1 min-h-[52px] rounded-[26px] items-center justify-center gap-[3px] py-1.5 px-1 active:opacity-80"
                  >
                    <IconComponent
                      size={19}
                      strokeWidth={isFocused ? 2.15 : 1.7}
                      color={isFocused ? colors.accentSoft : colors.textSecondary}
                    />
                    <Text
                      className={
                        isFocused
                          ? "text-[10.5px] font-semibold text-surface"
                          : "text-[10.5px] font-medium text-surface/[0.68]"
                      }
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
        </LiquidSurface>
      </Animated.View>

      {/* Detached Role-Specific Liquid Glass Action Orb */}
      <Animated.View layout={layoutTransition} style={orbAnimatedStyle}>
        <LiquidSurface
          tintColor={
            showOrbHighlight
              ? "rgba(212, 88, 28, 0.34)"
              : "rgba(24, 24, 26, 0.44)"
          }
          className={`w-[58px] h-[58px] rounded-[29px] ${showOrbHighlight ? "border-accentSoft/[0.55]" : ""
            }`}
          nativeStyle={styles.scanOrbNative}
        >
          <Pressable
            accessibilityRole={config.orb.kind === "tab" ? "tab" : "button"}
            accessibilityState={
              config.orb.kind === "tab" ? { selected: isOrbActive } : undefined
            }
            accessibilityLabel={config.orb.label}
            onPressIn={() => {
              if (!reducedMotion) {
                orbPressScale.set(withSpring(0.92, LIQUID_SPRING));
              }
            }}
            onPressOut={() => {
              if (!reducedMotion) {
                orbPressScale.set(withSpring(1, LIQUID_SPRING));
              }
            }}
            onPress={handleOrbPress}
            onLongPress={() => {
              if (orbTabRoute) handleLongPressRoute(orbTabRoute.key);
            }}
            className={`flex-1 items-center justify-center ${showOrbHighlight ? "bg-accent/[0.22]" : ""
              }`}
          >
            <OrbIcon
              size={22}
              color={showOrbHighlight ? colors.accentSoft : colors.textPrimary}
              strokeWidth={showOrbHighlight ? 2.15 : 1.85}
            />
            {showMaintenanceBadge ? (
              <View className="absolute top-2.5 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-danger items-center justify-center">
                <Text className="text-surface text-[10px] font-bold">
                  {openMaintenanceCount > 9 ? "9+" : openMaintenanceCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </LiquidSurface>
      </Animated.View>
    </Animated.View>
  );

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 bottom-0 px-4 pt-2"
      style={{ paddingBottom: bottomInset }}
    >
      {SUPPORTS_LIQUID_GLASS ? (
        <GlassContainer spacing={10} style={styles.nativeContainer}>
          {dockContent}
        </GlassContainer>
      ) : (
        <View className="w-full items-center">{dockContent}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  nativeContainer: {
    width: "100%",
    alignItems: "center",
  },
  liquidNative: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
    overflow: "hidden",
  },
  pillExpanded: {
    borderRadius: 32,
    minHeight: 62,
  },
  pillCollapsed: {
    borderRadius: 32,
    minHeight: 50,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  scanOrbNative: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
});
