import { useStudioStore } from "@/store/useStudioStore";

export const bookingService = {
  listForCurrentUser: () => {
    const { bookings, sessionUser } = useStudioStore.getState();
    if (!sessionUser) return [];
    if (sessionUser.role === "renter") {
      return bookings.filter((b) => b.renter_id === sessionUser.id);
    }
    return bookings;
  },
  isUnitAvailableForRange: (unitId: string, startAt: string, endAt: string) =>
    useStudioStore.getState().isUnitAvailableForRange(unitId, startAt, endAt),
  createBooking: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["createBooking"]>) =>
    useStudioStore.getState().createBooking(...args),
  submitPaymentProof: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["submitPaymentProof"]>) =>
    useStudioStore.getState().submitPaymentProof(...args),
  verifyPayment: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["verifyPayment"]>) =>
    useStudioStore.getState().verifyPayment(...args),
};
