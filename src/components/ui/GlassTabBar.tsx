import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Camera,
  ClipboardList,
  LayoutGrid,
  QrCode,
  User,
} from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const TAB_ICONS: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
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

export function GlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets: tabInsets,
}: TabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const haptics = useHaptics();
  const bottomInset = Math.max(tabInsets?.bottom ?? safeInsets.bottom, spacing.md);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        { paddingBottom: bottomInset },
      ]}
    >
      <View style={styles.barWrap} accessibilityRole="tablist">
        {Platform.OS !== "web" ? (
          <BlurView intensity={42} tint="dark" style={StyleSheet.absoluteFill} />
        ) : null}
        <View style={styles.barRow}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const label =
              typeof options.title === "string"
                ? options.title
                : TAB_LABELS[route.name] ?? route.name;
            const IconComponent = TAB_ICONS[route.name] ?? LayoutGrid;
            const isScan = route.name === "scan";

            const onPress = () => {
              haptics.light();
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: "tabLongPress",
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={label}
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [
                  styles.tabButton,
                  isScan && styles.scanTabButton,
                  isFocused && !isScan && styles.tabButtonActive,
                  isScan && isFocused && styles.scanTabButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <IconComponent
                  size={isScan ? 22 : 20}
                  strokeWidth={isFocused ? 2.1 : 1.7}
                  color={
                    isScan
                      ? colors.accentInk
                      : isFocused
                        ? colors.accentSoft
                        : colors.textSecondary
                  }
                />
                {!isScan ? (
                  <Text
                    style={[
                      styles.tabLabel,
                      isFocused && styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                ) : null}
                {isFocused && !isScan ? <View style={styles.activeBar} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  barWrap: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glassBorderStrong,
    backgroundColor: "rgba(12, 12, 12, 0.84)",
    overflow: "hidden",
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 6,
  },
  tabButtonActive: {
    backgroundColor: "rgba(224, 224, 224, 0.08)",
  },
  scanTabButton: {
    flex: 0,
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.accent,
    marginHorizontal: 4,
  },
  scanTabButtonActive: {
    backgroundColor: colors.accentSoft,
  },
  pressed: {
    opacity: 0.8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  tabLabelActive: {
    color: colors.textPrimary,
    fontWeight: "600",
  },
  activeBar: {
    position: "absolute",
    bottom: 3,
    width: 18,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
