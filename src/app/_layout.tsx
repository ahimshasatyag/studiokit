import "../global.css";
import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { colors } from "@/theme/colors";
import { useStudioStore } from "@/store/useStudioStore";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const bootstrap = useStudioStore((s) => s.bootstrap);

  useEffect(() => {
    bootstrap();
    // Safety net: splash.tsx hides native splash on VideoView onFirstFrameRender,
    // this guarantees it still hides if deep-linked to another screen.
    const safetyTimer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 1500);
    return () => clearTimeout(safetyTimer);
  }, [bootstrap]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.base },
            animation: "fade_from_bottom",
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="equipment/[id]" />
          <Stack.Screen name="equipment/form" />
          <Stack.Screen name="unit/[unitId]" />
          <Stack.Screen name="booking/create" />
          <Stack.Screen name="booking/[id]" />
          <Stack.Screen name="qc/[bookingItemId]" />
          <Stack.Screen name="maintenance/index" />
          <Stack.Screen name="categories" />
          <Stack.Screen name="notifications" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
});
