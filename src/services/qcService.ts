import { useStudioStore } from "@/store/useStudioStore";

export const qcService = {
  getInspectionsForBookingItem: (bookingItemId: string) =>
    useStudioStore
      .getState()
      .inspections.filter((i) => i.booking_item_id === bookingItemId),
  getInspectionsForUnit: (unitId: string) =>
    useStudioStore.getState().inspections.filter((i) => i.unit_id === unitId),
  submitInspection: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["submitQcInspection"]>) =>
    useStudioStore.getState().submitQcInspection(...args),
  syncOfflineQueue: () => useStudioStore.getState().syncOfflineQueue(),
};
