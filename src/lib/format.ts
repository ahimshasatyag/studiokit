import type {
  BookingStatus,
  GuaranteeStatus,
  GuaranteeType,
  ItemCondition,
  MaintenanceStatus,
  UnitStatus,
  UserRole,
} from "@/types/database";

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return "-";
  const date = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  const months = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "Belum sinkron";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatShortDate(iso)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function diffDaysInclusive(startIso: string, endIso: string): number {
  const s = new Date(`${startIso.slice(0, 10)}T00:00:00`).getTime();
  const e = new Date(`${endIso.slice(0, 10)}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin Studio";
    case "staff_qc":
      return "Staff QC";
    case "renter":
      return "Penyewa";
  }
}

export function getUnitStatusLabel(status: UnitStatus): string {
  switch (status) {
    case "available":
      return "Tersedia";
    case "rented":
      return "Disewa";
    case "maintenance":
      return "Maintenance";
    case "retired":
      return "Nonaktif";
  }
}

export function getBookingStatusLabel(status: BookingStatus): string {
  switch (status) {
    case "pending":
      return "Menunggu";
    case "approved":
      return "Disetujui";
    case "active":
      return "Aktif Disewa";
    case "returned":
      return "Kembali (Cek)";
    case "completed":
      return "Selesai";
    case "cancelled":
      return "Dibatalkan";
  }
}

export function getGuaranteeTypeLabel(type: GuaranteeType): string {
  switch (type) {
    case "deposit":
      return "Deposit Tunai / Transfer";
    case "document":
      return "Dokumen (KTP / SIM / PO)";
    case "external_person":
      return "Penjamin Eksternal";
    case "internal_admin":
      return "Penjamin Internal Admin";
  }
}

export function getGuaranteeStatusLabel(status: GuaranteeStatus): string {
  switch (status) {
    case "pending":
      return "Menunggu Verifikasi";
    case "verified":
      return "Terverifikasi";
    case "rejected":
      return "Ditolak";
    case "released":
      return "Jaminan Dilepas";
  }
}

export function getConditionLabel(condition: ItemCondition): string {
  switch (condition) {
    case "ok":
      return "Baik";
    case "missing":
      return "Hilang";
    case "damaged":
      return "Rusak";
  }
}

export function getMaintenanceStatusLabel(status: MaintenanceStatus): string {
  switch (status) {
    case "open":
      return "Perlu Servis";
    case "in_progress":
      return "Sedang Diservis";
    case "resolved":
      return "Selesai Servis";
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
