import { Stack } from "expo-router";
import { colors } from "@/theme/colors";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.base },
        animation: "fade",
      }}
    >
      <Stack.Screen name="splash" />
      <Stack.Screen name="login" options={{ animation: "none" }} />
      <Stack.Screen name="register" options={{ animation: "fade_from_bottom" }} />
    </Stack>
  );
}
