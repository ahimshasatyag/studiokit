import { useEffect, useState } from "react";

/**
 * Returns `true` immediately on the exact render when `activeTab` changes,
 * showing a brief skeleton for `durationMs` before settling into the new tab.
 *
 * No synchronous `setState` in `useEffect` and zero flash of the new tab content.
 */
export function useTabSkeleton<T>(activeTab: T, durationMs = 220): boolean {
  const [settledTab, setSettledTab] = useState<T>(activeTab);

  useEffect(() => {
    if (settledTab === activeTab) return;
    const timer = setTimeout(() => {
      setSettledTab(activeTab);
    }, durationMs);
    return () => clearTimeout(timer);
  }, [activeTab, durationMs, settledTab]);

  return settledTab !== activeTab;
}
