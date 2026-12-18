import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useStudioStore } from "@/store/useStudioStore";

/**
 * Shows a brief, smooth skeleton whenever a screen is focused (e.g. switching
 * navbar tabs or opening a stack screen) or while the store is still hydrating.
 *
 * Uses `ready = false` on mount and resets `ready = false` on blur cleanup so
 * the skeleton appears immediately on frame 1 with zero content flash.
 */
export function useFocusSkeleton(durationMs = 260): boolean {
  const hydrated = useStudioStore((s) => s.hydrated);
  const [ready, setReady] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        setReady(true);
      }, durationMs);

      return () => {
        clearTimeout(timer);
        setReady(false);
      };
    }, [durationMs])
  );

  return !hydrated || !ready;
}
