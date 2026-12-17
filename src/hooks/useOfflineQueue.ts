import { useStudioStore } from "@/store/useStudioStore";

export function useOfflineQueue() {
  const queue = useStudioStore((s) => s.offlineQueue);
  const simulatedOffline = useStudioStore((s) => s.simulatedOffline);
  const setSimulatedOffline = useStudioStore((s) => s.setSimulatedOffline);
  const syncOfflineQueue = useStudioStore((s) => s.syncOfflineQueue);

  return {
    queue,
    pendingCount: queue.length,
    simulatedOffline,
    setSimulatedOffline,
    syncOfflineQueue,
  };
}
