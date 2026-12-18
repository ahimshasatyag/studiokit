import { useMemo } from "react";
import { useStudioStore } from "@/store/useStudioStore";
import { useAuth } from "@/hooks/useAuth";
import {
  formatIDR,
  formatShortDate,
  getGuaranteeTypeLabel,
} from "@/lib/format";

export type NotificationCategory =
  | "guarantee"
  | "booking"
  | "qc"
  | "payment"
  | "maintenance";

export type NotificationPriority = "info" | "warning" | "danger" | "success";

export interface StudioNotification {
  id: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  body: string;
  timestamp: string;
  route: string;
  read: boolean;
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes real, role-scoped notifications directly from StudioKit PRD state:
 * - Guarantee verification, anti self-approval / plafon limit warnings, release
 * - Rental schedule: due today, overdue, ready for QC check-out
 * - QC inspections & offline queue pending sync
 * - Payment proofs pending / verified / rejected
 * - Unit maintenance alerts (Owner & Admin only)
 */
export function useNotifications() {
  const { user, canManageInventory, canVerifyGuarantees, canInspectQc } = useAuth();
  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const payments = useStudioStore((s) => s.payments);
  const maintenanceLogs = useStudioStore((s) => s.maintenanceLogs);
  const offlineQueue = useStudioStore((s) => s.offlineQueue);
  const readIds = useStudioStore((s) => s.readNotificationIds);
  const getAdminActiveExposure = useStudioStore((s) => s.getAdminActiveExposure);
  const markNotificationRead = useStudioStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useStudioStore((s) => s.markAllNotificationsRead);

  const notifications = useMemo<StudioNotification[]>(() => {
    if (!user) return [];
    const today = getTodayIso();
    const readSet = new Set(readIds);
    const items: StudioNotification[] = [];

    const push = (n: Omit<StudioNotification, "read">) => {
      items.push({ ...n, read: readSet.has(n.id) });
    };

    const getEqName = (eqId?: string) =>
      equipments.find((e) => e.id === eqId)?.name ?? "Alat Produksi";

    // 1. Offline QC Queue Alerts (for Staff QC, Admin, Owner)
    if (canInspectQc && offlineQueue.length > 0) {
      const latest = offlineQueue[0];
      push({
        id: `offline-queue-${offlineQueue.length}`,
        category: "qc",
        priority: "warning",
        title: `${offlineQueue.length} Inspeksi QC Menunggu Sinkronisasi`,
        body: "Data checklist & foto tersimpan lokal. Ketuk untuk menyinkronkan ke server saat sinyal stabil.",
        timestamp: latest.captured_at_device,
        route: "/(tabs)/profile",
      });
    }

    // 2. Admin Guarantee Limit Exposure Alert (>= 80% of plafon)
    if (user.role === "admin" && user.can_guarantee && user.guarantee_limit > 0) {
      const used = getAdminActiveExposure(user.id);
      const ratio = used / user.guarantee_limit;
      if (ratio >= 0.8) {
        push({
          id: `admin-limit-${user.id}-${used}`,
          category: "guarantee",
          priority: "warning",
          title: "Plafon Penjamin Internal Mendekati Batas",
          body: `Eksposur aktif Anda ${formatIDR(used)} dari batas ${formatIDR(user.guarantee_limit)}. Pengajuan melebihi plafon memerlukan override Owner.`,
          timestamp: new Date().toISOString(),
          route: "/(tabs)/profile",
        });
      }
    }

    // 3. Booking, Schedule, Guarantee & QC Gatekeeping Notifications
    const scopedBookings =
      user.role === "renter"
        ? bookings.filter((b) => b.renter_id === user.id)
        : bookings;

    for (const b of scopedBookings) {
      const firstItem = b.items[0];
      const eqName = getEqName(firstItem?.equipment_id);
      const endDate = b.end_at.slice(0, 10);

      // Overdue rental
      if (b.status === "active" && endDate < today) {
        push({
          id: `overdue-${b.id}`,
          category: "booking",
          priority: "danger",
          title: `Sewa Terlambat · ${b.booking_code}`,
          body: `${eqName} (${b.renter_name}) melewati jadwal kembali ${formatShortDate(b.end_at)}. Segera proses check-in QC.`,
          timestamp: b.end_at,
          route: `/booking/${b.id}`,
        });
      } else if (b.status === "active" && endDate === today) {
        // Due today
        push({
          id: `due-today-${b.id}`,
          category: "booking",
          priority: "warning",
          title: `Jatuh Tempo Hari Ini · ${b.booking_code}`,
          body: `${eqName} dijadwalkan kembali hari ini (${formatShortDate(b.end_at)}). Siapkan inspeksi QC check-in.`,
          timestamp: b.created_at,
          route: `/booking/${b.id}`,
        });
      }

      // Pending Guarantee Verification (Owner/Admin actionable; Renter status update)
      if (b.guarantee.status === "pending" && b.status !== "cancelled") {
        if (canVerifyGuarantees) {
          push({
            id: `guarantee-pending-staff-${b.id}`,
            category: "guarantee",
            priority: "warning",
            title: `Verifikasi Jaminan · ${b.booking_code}`,
            body: `${b.renter_name} mengajukan ${getGuaranteeTypeLabel(b.guarantee.guarantee_type)} untuk ${eqName}. Check-out QC terkunci hingga diverifikasi.`,
            timestamp: b.created_at,
            route: `/booking/${b.id}`,
          });
        } else if (user.role === "renter") {
          push({
            id: `guarantee-pending-renter-${b.id}`,
            category: "guarantee",
            priority: "info",
            title: `Jaminan Sedang Ditinjau · ${b.booking_code}`,
            body: `Pengajuan ${getGuaranteeTypeLabel(b.guarantee.guarantee_type)} untuk ${eqName} menunggu verifikasi Admin/Owner.`,
            timestamp: b.created_at,
            route: `/booking/${b.id}`,
          });
        }
      }

      // Guarantee Verified & Ready for QC Check-out (Staff QC + Renter)
      if (b.status === "approved" && b.guarantee.status === "verified") {
        push({
          id: `qc-ready-${b.id}`,
          category: "qc",
          priority: "success",
          title: `Siap Check-out QC · ${b.booking_code}`,
          body:
            user.role === "staff_qc"
              ? `Jaminan terverifikasi. Pindai QR unit ${eqName} untuk memulai checklist serah-terima.`
              : `Jaminan Anda telah terverifikasi. ${eqName} siap diambil pada ${formatShortDate(b.start_at)}.`,
          timestamp: b.guarantee.verified_at ?? b.created_at,
          route: `/booking/${b.id}`,
        });
      }

      // Guarantee Released (Completed clean return)
      if (b.guarantee.status === "released") {
        push({
          id: `guarantee-released-${b.id}`,
          category: "guarantee",
          priority: "success",
          title: `Jaminan Dilepas · ${b.booking_code}`,
          body: `Pengembalian ${eqName} lulus QC tanpa kerusakan. Status jaminan telah ditandai dilepas.`,
          timestamp: b.guarantee.released_at ?? b.created_at,
          route: `/booking/${b.id}`,
        });
      }

      // Guarantee Rejected
      if (b.guarantee.status === "rejected") {
        push({
          id: `guarantee-rejected-${b.id}`,
          category: "guarantee",
          priority: "danger",
          title: `Jaminan Ditolak · ${b.booking_code}`,
          body: b.guarantee.reason
            ? `Alasan: ${b.guarantee.reason}`
            : `Pengajuan jaminan untuk ${eqName} tidak dapat disetujui.`,
          timestamp: b.created_at,
          route: `/booking/${b.id}`,
        });
      }
    }

    // 4. Payment Notifications (Owner, Admin, and Renter — never Staff QC)
    if (user.role !== "staff_qc") {
      const bookingMap = new Map(scopedBookings.map((b) => [b.id, b]));
      for (const p of payments) {
        const b = bookingMap.get(p.booking_id);
        if (!b) continue;
        if (p.status === "pending" && canVerifyGuarantees) {
          push({
            id: `pay-pending-${p.id}`,
            category: "payment",
            priority: "warning",
            title: `Bukti Bayar Masuk · ${b.booking_code}`,
            body: `${b.renter_name} mengunggah bukti ${p.method} sebesar ${formatIDR(p.amount)}. Ketuk untuk verifikasi.`,
            timestamp: p.created_at,
            route: `/booking/${b.id}`,
          });
        } else if (p.status === "verified" && user.role === "renter") {
          push({
            id: `pay-verified-${p.id}`,
            category: "payment",
            priority: "success",
            title: `Pembayaran Terverifikasi · ${b.booking_code}`,
            body: `Pembayaran ${formatIDR(p.amount)} via ${p.method} telah dikonfirmasi oleh Admin Studio.`,
            timestamp: p.created_at,
            route: `/booking/${b.id}`,
          });
        }
      }
    }

    // 5. Maintenance Alerts (Owner & Admin only)
    if (canManageInventory) {
      for (const log of maintenanceLogs) {
        if (log.status === "resolved") continue;
        const unit = units.find((u) => u.id === log.unit_id);
        const eqName = getEqName(unit?.equipment_id);
        push({
          id: `maint-${log.id}-${log.status}`,
          category: "maintenance",
          priority: log.status === "open" ? "danger" : "warning",
          title:
            log.status === "open"
              ? `Unit Masuk Maintenance · ${unit?.serial_number ?? log.unit_id}`
              : `Servis Sedang Berjalan · ${unit?.serial_number ?? log.unit_id}`,
          body: `${eqName}: ${log.issue_description}`,
          timestamp: log.created_at,
          route: "/maintenance",
        });
      }
    }

    return items.sort((a, b) => (b.timestamp > a.timestamp ? 1 : -1));
  }, [
    user,
    bookings,
    equipments,
    units,
    payments,
    maintenanceLogs,
    offlineQueue,
    readIds,
    canManageInventory,
    canVerifyGuarantees,
    canInspectQc,
    getAdminActiveExposure,
  ]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return {
    notifications,
    unreadCount,
    markRead: markNotificationRead,
    markAllRead: () => markAllNotificationsRead(notifications.map((n) => n.id)),
  };
}
