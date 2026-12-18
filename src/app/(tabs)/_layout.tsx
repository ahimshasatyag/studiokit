import React from "react";
import { Redirect, Tabs } from "expo-router";
import { GlassTabBar } from "@/components/ui/GlassTabBar";
import { useAuth } from "@/hooks/useAuth";
import { TabBarCollapseProvider } from "@/hooks/useTabBarCollapse";

export default function TabsLayout() {
  const { hydrated, isAuthenticated } = useAuth();

  if (hydrated && !isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <TabBarCollapseProvider>
      <Tabs
        tabBar={(props) => <GlassTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: "#000000" },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Beranda" }} />
        <Tabs.Screen name="catalog" options={{ title: "Katalog" }} />
        <Tabs.Screen name="admin-catalog" options={{ title: "Katalog Admin" }} />
        <Tabs.Screen name="inventory" options={{ title: "Inventaris" }} />
        <Tabs.Screen name="scan" options={{ title: "Scan QR" }} />
        <Tabs.Screen name="bookings" options={{ title: "Sewa" }} />
        <Tabs.Screen name="admin-bookings" options={{ title: "Booking Admin" }} />
        <Tabs.Screen name="qc-queue" options={{ title: "Antrean QC" }} />
        <Tabs.Screen name="transactions" options={{ title: "Transaksi" }} />
        <Tabs.Screen name="profile" options={{ title: "Profil" }} />
      </Tabs>
    </TabBarCollapseProvider>
  );
}
