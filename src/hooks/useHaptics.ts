import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export function useHaptics() {
  const isNative = Platform.OS === "ios" || Platform.OS === "android";

  const light = () => {
    if (!isNative) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const medium = () => {
    if (!isNative) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const success = () => {
    if (!isNative) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const warning = () => {
    if (!isNative) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  };

  const error = () => {
    if (!isNative) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  return { light, medium, success, warning, error };
}
