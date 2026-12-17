import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import type { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import {
  GlassContainer,
  GlassView,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  Camera,
  ChevronUp,
  ClipboardList,
  LayoutGrid,
  QrCode,
  User,
} from "lucide-react-native";
import { colors, spacing } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabBarCollapse } from "@/hooks/useTabBarCollapse";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

type IconComp = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

const TAB_ICONS: Record<string, IconComp> = {
  index: LayoutGrid,
  catalog: Camera,
  scan: QrCode,
  bookings: ClipboardList,
  profile: User,
};

const TAB_LABELS: Record<string, string> = {
  index: "Beranda",
  catalog: "Katalog",
  scan: "Scan QR",
  bookings: "Sewa",
  profile: "Profil",
};

const SUPPORTS_LIQUID_GLASS = Platform.OS === "ios" && isLiquidGlassAvailable();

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
  tintColor = "rgba(18, 18, 18, 0.56)",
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
      className={`bg-[#101010]/[0.78] border border-surface/20 overflow-hidden ${className}`}
      style={[styles.fallbackShadow, nativeStyle]}
    >
      {Platform.OS !== "web" ? (
        <BlurView intensity={52} tint="dark" style={StyleSheet.absoluteFill} />
      ) : null}
      {/* Specular top rim for liquid glass depth on Android & Web */}
      <View
        pointerEvents="none"
        className="absolute top-0 left-4 right-4 h-[1px] bg-white/[0.22]"
      />
      {children}
    </View>
  );
}

export function GlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets: tabInsets,
}: TabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const { collapsed, expand } = useTabBarCollapse();

  const bottomInset = Math.max(tabInsets?.bottom ?? safeInsets.bottom, spacing.md);
  const activeRoute = state.routes[state.index];
  const scanRoute = state.routes.find((r) => r.name === "scan");
  const navRoutes = state.routes.filter((r) => r.name !== "scan");
  const isScanFocused = activeRoute?.name === "scan";

  const collapseAnim = useSharedValue(0);

  useEffect(() => {
    expand();
  }, [state.index, expand]);

  useEffect(() => {
    if (reducedMotion) {
      collapseAnim.set(collapsed ? 1 : 0);
      return;
    }
    collapseAnim.set(
      withSpring(collapsed ? 1 : 0, {
        damping: 22,
        stiffness: 210,
        mass: 0.85,
      })
    );
  }, [collapsed, collapseAnim, reducedMotion]);

  const dockAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: collapseAnim.value * 4 }],
  }));

  const orbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withTiming(collapsed ? 0.94 : 1, { duration: 180 }) }],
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

  const ActiveIcon = TAB_ICONS[activeRoute?.name ?? "index"] ?? LayoutGrid;
  const activeDescriptor = activeRoute ? descriptors[activeRoute.key] : undefined;
  const activeTitle =
    typeof activeDescriptor?.options.title === "string"
      ? activeDescriptor.options.title
      : TAB_LABELS[activeRoute?.name ?? "index"] ?? "Beranda";

  const layoutTransition = reducedMotion
    ? undefined
    : LinearTransition.springify().damping(22).stiffness(220);

  const dockContent = (
    <Animated.View
      layout={layoutTransition}
      className={`w-full flex-row items-center gap-2.5 ${
        collapsed ? "justify-center" : "justify-between"
      }`}
      style={dockAnimatedStyle}
    >
      {/* Main Collapsing Liquid Glass Navigation Pill */}
      <Animated.View
        layout={layoutTransition}
        className={collapsed ? "flex-none" : "flex-1"}
      >
        <LiquidSurface
          className={
            collapsed
              ? "rounded-[30px] min-h-[50px] px-2 py-[5px]"
              : "rounded-[30px] min-h-[60px] px-1.5 py-[5px]"
          }
          nativeStyle={collapsed ? styles.pillCollapsed : styles.pillExpanded}
        >
          {collapsed ? (
            <Animated.View
              key="collapsed-pill"
              entering={reducedMotion ? undefined : FadeIn.duration(160)}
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
                <View className="w-[34px] h-[34px] rounded-full bg-surface/10 items-center justify-center">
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
              key="expanded-pill"
              entering={reducedMotion ? undefined : FadeIn.duration(180)}
              exiting={reducedMotion ? undefined : FadeOut.duration(120)}
              className="flex-row items-center justify-between gap-0.5"
              accessibilityRole="tablist"
            >
              {navRoutes.map((route) => {
                const { options } = descriptors[route.key];
                const isFocused = activeRoute?.key === route.key;
                const label =
                  typeof options.title === "string"
                    ? options.title
                    : TAB_LABELS[route.name] ?? route.name;
                const IconComponent = TAB_ICONS[route.name] ?? LayoutGrid;

                return (
                  <Pressable
                    key={route.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={label}
                    onPress={() => handleSelectRoute(route.key, isFocused)}
                    onLongPress={() => handleLongPressRoute(route.key)}
                    className={[
                      "flex-1 min-h-[50px] rounded-[24px] items-center justify-center gap-[3px] py-1.5 px-1 active:opacity-75",
                      isFocused ? "bg-surface/[0.12]" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <IconComponent
                      size={19}
                      strokeWidth={isFocused ? 2.1 : 1.7}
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
                    {isFocused ? (
                      <View className="absolute bottom-1 w-4 h-[2.5px] rounded-full bg-accent" />
                    ) : null}
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
        </LiquidSurface>
      </Animated.View>

      {/* Detached Liquid Glass Scan QR Orb */}
      {scanRoute ? (
        <Animated.View layout={layoutTransition} style={orbAnimatedStyle}>
          <LiquidSurface
            tintColor={
              isScanFocused
                ? "rgba(255, 147, 94, 0.92)"
                : "rgba(212, 88, 28, 0.92)"
            }
            className={`w-[56px] h-[56px] rounded-[28px] border-accentSoft/[0.55] ${
              isScanFocused ? "bg-accentSoft" : "bg-accent"
            }`}
            nativeStyle={styles.scanOrbNative}
          >
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isScanFocused }}
              accessibilityLabel="Scan QR Unit"
              onPress={() => handleSelectRoute(scanRoute.key, isScanFocused)}
              onLongPress={() => handleLongPressRoute(scanRoute.key)}
              className="flex-1 items-center justify-center active:opacity-75"
            >
              <QrCode size={22} color={colors.accentInk} strokeWidth={2.15} />
            </Pressable>
          </LiquidSurface>
        </Animated.View>
      ) : null}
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
    borderColor: "rgba(224, 224, 224, 0.22)",
    overflow: "hidden",
  },
  pillExpanded: {
    borderRadius: 30,
    minHeight: 60,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  pillCollapsed: {
    borderRadius: 30,
    minHeight: 50,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  scanOrbNative: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  fallbackShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
});
