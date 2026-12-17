import { useStudioStore } from "@/store/useStudioStore";

export const guaranteeService = {
  getAdminActiveExposure: (adminId: string) =>
    useStudioStore.getState().getAdminActiveExposure(adminId),
  verifyGuarantee: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["verifyGuarantee"]>) =>
    useStudioStore.getState().verifyGuarantee(...args),
  updateAdminPolicy: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["updateAdminGuaranteePolicy"]>) =>
    useStudioStore.getState().updateAdminGuaranteePolicy(...args),
};
