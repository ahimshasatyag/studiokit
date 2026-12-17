import React from "react";
import { Redirect, Tabs } from "expo-router";
import { GlassTabBar } from "@/components/ui/GlassTabBar";
import { useAuth } from "@/hooks/useAuth";

export default function TabsLayout() {
  const { hydrated, isAuthenticated } = useAuth();

  if (hydrated && !isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#000000" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda" }} />
      <Tabs.Screen name="catalog" options={{ title: "Katalog" }} />
      <Tabs.Screen name="scan" options={{ title: "Scan QR" }} />
      <Tabs.Screen name="bookings" options={{ title: "Sewa" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
    </Tabs>
  );
}
