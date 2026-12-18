import React from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  centered?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  centered = false,
  onBack,
  rightSlot,
  className = "",
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  const handleBack = () => {
    haptics.light();
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  return (
    <View
      className={`px-5 pb-3 bg-base ${className}`}
      style={{ paddingTop: Math.max(insets.top, 12) + 8 }}
    >
      <View className="flex-row items-center gap-3">
        {showBack ? (
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            className="w-11 h-11 rounded-[14px] bg-surface/[0.07] border border-surface/[0.14] items-center justify-center active:opacity-70"
          >
            <ChevronLeft size={22} color={colors.textPrimary} strokeWidth={1.9} />
          </Pressable>
        ) : null}

        <View className={`flex-1 gap-0.5 ${centered ? "items-center" : ""}`}>
          <Text
            className={`text-surface text-[22px] font-bold tracking-[-0.3px] ${
              centered ? "text-center" : ""
            }`}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className={`text-surface/[0.68] text-[13px] ${
                centered ? "text-center" : ""
              }`}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightSlot ? (
          <View className="shrink-0">{rightSlot}</View>
        ) : centered && showBack ? (
          <View className="w-11 h-11 shrink-0" />
        ) : null}
      </View>
    </View>
  );
}
