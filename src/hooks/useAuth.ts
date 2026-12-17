import { useStudioStore } from "@/store/useStudioStore";

export function useAuth() {
  const hydrated = useStudioStore((s) => s.hydrated);
  const user = useStudioStore((s) => s.sessionUser);
  const isDemoMode = useStudioStore((s) => s.isDemoMode);
  const loginWithEmail = useStudioStore((s) => s.loginWithEmail);
  const registerAccount = useStudioStore((s) => s.registerAccount);
  const switchDemoRole = useStudioStore((s) => s.switchDemoRole);
  const logout = useStudioStore((s) => s.logout);

  const isStaff = user?.role === "owner" || user?.role === "admin" || user?.role === "staff_qc";
  const canManageInventory = user?.role === "owner" || user?.role === "admin";
  const canVerifyGuarantees = user?.role === "owner" || user?.role === "admin";
  const canInspectQc = isStaff;
  const isOwner = user?.role === "owner";

  return {
    hydrated,
    user,
    isAuthenticated: Boolean(user),
    isDemoMode,
    isStaff,
    isOwner,
    canManageInventory,
    canVerifyGuarantees,
    canInspectQc,
    loginWithEmail,
    registerAccount,
    switchDemoRole,
    logout,
  };
}
