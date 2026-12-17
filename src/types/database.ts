export type UserRole = "owner" | "admin" | "staff_qc" | "renter";

export type UnitStatus = "available" | "rented" | "maintenance" | "retired";

export type BookingStatus =
  | "pending"
  | "approved"
  | "active"
  | "returned"
  | "completed"
  | "cancelled";

export type GuaranteeType =
  | "deposit"
  | "document"
  | "external_person"
  | "internal_admin";

export type GuaranteeStatus = "pending" | "verified" | "rejected" | "released";

export type QcType = "checkout" | "checkin";

export type ItemCondition = "ok" | "missing" | "damaged";

export type OverallCondition = "good" | "minor_issue" | "damaged";

export type PaymentType = "dp" | "settlement" | "deposit" | "penalty" | "refund";

export type PaymentStatus = "pending" | "verified" | "rejected";

export type MaintenanceStatus = "open" | "in_progress" | "resolved";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  can_guarantee: boolean;
  guarantee_limit: number;
  avatar_url?: string | null;
}

export interface EquipmentCategory {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface EquipmentKitTemplate {
  id: string;
  equipment_id: string;
  item_name: string;
  qty_default: number;
  is_critical: boolean;
}

export interface Equipment {
  id: string;
  category_id: string;
  name: string;
  brand: string;
  daily_rate: number;
  deposit_amount: number;
  specs: Record<string, string>;
  thumbnail_url?: string | null;
  is_active: boolean;
  kit_templates: EquipmentKitTemplate[];
}

export interface EquipmentUnit {
  id: string;
  equipment_id: string;
  serial_number: string;
  qr_code: string;
  status: UnitStatus;
}

export interface BookingGuarantee {
  id: string;
  booking_id: string;
  guarantee_type: GuaranteeType;
  guarantor_profile_id?: string | null;
  guarantor_name?: string | null;
  external_name?: string | null;
  external_phone?: string | null;
  doc_type?: string | null;
  doc_storage_path?: string | null;
  status: GuaranteeStatus;
  verified_by?: string | null;
  verified_by_name?: string | null;
  reason?: string | null;
  verified_at?: string | null;
  released_at?: string | null;
}

export interface BookingItem {
  id: string;
  booking_id: string;
  equipment_id: string;
  unit_id: string;
  daily_rate_snapshot: number;
  subtotal: number;
}

export interface Booking {
  id: string;
  renter_id: string;
  renter_name: string;
  booking_code: string;
  start_at: string; // ISO date string YYYY-MM-DD
  end_at: string;   // ISO date string YYYY-MM-DD
  status: BookingStatus;
  total_price: number;
  deposit_total: number;
  penalty_total: number;
  notes?: string | null;
  created_at: string;
  items: BookingItem[];
  guarantee: BookingGuarantee;
}

export interface QcChecklistResult {
  id: string;
  inspection_id: string;
  item_name_snapshot: string;
  expected_qty: number;
  actual_qty: number;
  condition: ItemCondition;
  note?: string | null;
}

export interface QcPhoto {
  id: string;
  inspection_id: string;
  storage_path: string;
  angle_label: string;
  created_at: string;
}

export interface QcInspection {
  id: string;
  booking_item_id: string;
  unit_id: string;
  inspector_id: string;
  inspector_name: string;
  type: QcType;
  overall_condition: OverallCondition;
  signature_url?: string | null;
  notes?: string | null;
  captured_at_device: string;
  synced_at_server?: string | null;
  checklist: QcChecklistResult[];
  photos: QcPhoto[];
}

export interface Payment {
  id: string;
  booking_id: string;
  type: PaymentType;
  amount: number;
  method: string;
  status: PaymentStatus;
  proof_path?: string | null;
  verified_by?: string | null;
  created_at: string;
}

export interface MaintenanceLog {
  id: string;
  unit_id: string;
  source_inspection_id?: string | null;
  issue_description: string;
  repair_cost: number;
  status: MaintenanceStatus;
  resolved_at?: string | null;
  created_at: string;
}

export interface OfflineQcQueueItem {
  id: string;
  booking_item_id: string;
  unit_id: string;
  type: QcType;
  overall_condition: OverallCondition;
  signature_text: string;
  notes: string;
  captured_at_device: string;
  checklist: Omit<QcChecklistResult, "id" | "inspection_id">[];
  photos: { storage_path: string; angle_label: string }[];
  status: "queued" | "syncing" | "failed";
  error_message?: string;
}
