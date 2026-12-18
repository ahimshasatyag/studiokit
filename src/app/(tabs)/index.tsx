import React from "react";
import { useAuth } from "@/hooks/useAuth";
import { OwnerHomeView } from "@/components/home/OwnerHomeView";
import { AdminHomeView } from "@/components/home/AdminHomeView";
import { StaffQcHomeView } from "@/components/home/StaffQcHomeView";
import { RenterHomeView } from "@/components/home/RenterHomeView";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { DashboardSkeleton } from "@/components/ui/ScreenSkeletons";

export default function DashboardScreen() {
  const { user } = useAuth();
  const showSkeleton = useFocusSkeleton();

  if (showSkeleton || !user) return <DashboardSkeleton />;

  switch (user.role) {
    case "owner":
      return <OwnerHomeView />;
    case "admin":
      return <AdminHomeView />;
    case "staff_qc":
      return <StaffQcHomeView />;
    case "renter":
    default:
      return <RenterHomeView />;
  }
}
