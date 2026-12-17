import type {
  Booking,
  Equipment,
  EquipmentCategory,
  EquipmentUnit,
  MaintenanceLog,
  Payment,
  Profile,
  QcInspection,
} from "@/types/database";

// Local Demo Mode dataset (used only when EXPO_PUBLIC_SUPABASE_URL is not configured).
// Clearly labeled as "Mode Demo Lokal" in the UI per transparency rules.

export const DEMO_PROFILES: Profile[] = [
  {
    id: "usr-owner-01",
    email: "owner@studiokit.id",
    full_name: "Raka Mahendra",
    phone: "0812-9001-1100",
    role: "owner",
    can_guarantee: true,
    guarantee_limit: 50000000,
  },
  {
    id: "usr-admin-01",
    email: "admin@studiokit.id",
    full_name: "Dina Larasati",
    phone: "0812-9001-2200",
    role: "admin",
    can_guarantee: true,
    guarantee_limit: 5000000,
  },
  {
    id: "usr-qc-01",
    email: "qc@studiokit.id",
    full_name: "Bima Pratama",
    phone: "0812-9001-3300",
    role: "staff_qc",
    can_guarantee: false,
    guarantee_limit: 0,
  },
  {
    id: "usr-renter-01",
    email: "penyewa@studiokit.id",
    full_name: "Nadia Kusuma",
    phone: "0813-8820-4410",
    role: "renter",
    can_guarantee: false,
    guarantee_limit: 0,
  },
];

export const DEMO_CATEGORIES: EquipmentCategory[] = [
  { id: "cat-cam", name: "Kamera", slug: "camera", sort_order: 1 },
  { id: "cat-lens", name: "Lensa", slug: "lens", sort_order: 2 },
  { id: "cat-light", name: "Lighting", slug: "lighting", sort_order: 3 },
  { id: "cat-audio", name: "Audio", slug: "audio", sort_order: 4 },
  { id: "cat-grip", name: "Grip & Gimbal", slug: "grip", sort_order: 5 },
];

export const DEMO_EQUIPMENTS: Equipment[] = [
  {
    id: "eq-fx3",
    category_id: "cat-cam",
    name: "Sony FX3 Cinema Line",
    brand: "Sony",
    daily_rate: 750000,
    deposit_amount: 1500000,
    specs: {
      Sensor: "Full-Frame 12.1MP Exmor R",
      Codec: "4K 120p 10-bit 4:2:2",
      Mount: "Sony E-Mount",
      Berat: "715g (body)",
    },
    thumbnail_url:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
    is_active: true,
    kit_templates: [
      { id: "kt-1", equipment_id: "eq-fx3", item_name: "Body Sony FX3 + Cap", qty_default: 1, is_critical: true },
      { id: "kt-2", equipment_id: "eq-fx3", item_name: "XLR Top Handle Unit", qty_default: 1, is_critical: true },
      { id: "kt-3", equipment_id: "eq-fx3", item_name: "Baterai NP-FZ100", qty_default: 3, is_critical: true },
      { id: "kt-4", equipment_id: "eq-fx3", item_name: "Dual Charger + Kabel USB-C", qty_default: 1, is_critical: false },
      { id: "kt-5", equipment_id: "eq-fx3", item_name: "Kartu CFexpress Type A 160GB", qty_default: 2, is_critical: true },
    ],
  },
  {
    id: "eq-gm2470",
    category_id: "cat-lens",
    name: "FE 24-70mm f/2.8 GM II",
    brand: "Sony",
    daily_rate: 350000,
    deposit_amount: 700000,
    specs: {
      Aperture: "f/2.8 konstan",
      Filter: "82mm",
      Mount: "Sony E-Mount",
      Berat: "695g",
    },
    thumbnail_url:
      "https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=900&q=80",
    is_active: true,
    kit_templates: [
      { id: "kt-6", equipment_id: "eq-gm2470", item_name: "Lensa FE 24-70mm GM II", qty_default: 1, is_critical: true },
      { id: "kt-7", equipment_id: "eq-gm2470", item_name: "Lens Hood ALC-SH168", qty_default: 1, is_critical: false },
      { id: "kt-8", equipment_id: "eq-gm2470", item_name: "Front & Rear Cap", qty_default: 2, is_critical: true },
      { id: "kt-9", equipment_id: "eq-gm2470", item_name: "Soft Case + Strap", qty_default: 1, is_critical: false },
    ],
  },
  {
    id: "eq-600d",
    category_id: "cat-light",
    name: "Aputure LS 600d Pro",
    brand: "Aputure",
    daily_rate: 550000,
    deposit_amount: 1000000,
    specs: {
      Output: "600W Daylight 5600K",
      Mount: "Bowens S-Mount",
      Power: "AC / Dual V-Mount",
      Weather: "Weather-Resistant",
    },
    thumbnail_url:
      "https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=900&q=80",
    is_active: true,
    kit_templates: [
      { id: "kt-10", equipment_id: "eq-600d", item_name: "Lamp Head LS 600d Pro", qty_default: 1, is_critical: true },
      { id: "kt-11", equipment_id: "eq-600d", item_name: "Control Box + Lightning Clamp", qty_default: 1, is_critical: true },
      { id: "kt-12", equipment_id: "eq-600d", item_name: "Hyper Reflector 55°", qty_default: 1, is_critical: false },
      { id: "kt-13", equipment_id: "eq-600d", item_name: "Kabel Head 3m + Neutrik AC", qty_default: 2, is_critical: true },
    ],
  },
  {
    id: "eq-mkh416",
    category_id: "cat-audio",
    name: "Sennheiser MKH 416 + MixPre-3",
    brand: "Sennheiser",
    daily_rate: 400000,
    deposit_amount: 800000,
    specs: {
      Pattern: "Super-Cardioid Shotgun",
      Recorder: "32-bit Float 3-Channel",
      Phantom: "48V Included",
      Boom: "Carbon Boompole 3m",
    },
    thumbnail_url:
      "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=900&q=80",
    is_active: true,
    kit_templates: [
      { id: "kt-14", equipment_id: "eq-mkh416", item_name: "Mic Sennheiser MKH 416", qty_default: 1, is_critical: true },
      { id: "kt-15", equipment_id: "eq-mkh416", item_name: "Sound Devices MixPre-3 II", qty_default: 1, is_critical: true },
      { id: "kt-16", equipment_id: "eq-mkh416", item_name: "Blimp + Deadcat Windscreen", qty_default: 1, is_critical: false },
      { id: "kt-17", equipment_id: "eq-mkh416", item_name: "Kabel XLR 5m", qty_default: 2, is_critical: false },
    ],
  },
  {
    id: "eq-rs4pro",
    category_id: "cat-grip",
    name: "DJI RS 4 Pro Combo",
    brand: "DJI",
    daily_rate: 325000,
    deposit_amount: 650000,
    specs: {
      Payload: "4.5 kg Carbon Arms",
      LiDAR: "Focus Pro LiDAR",
      Baterai: "13 Jam BG30 Grip",
      Mount: "Native Vertical Switch",
    },
    thumbnail_url:
      "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=900&q=80",
    is_active: true,
    kit_templates: [
      { id: "kt-18", equipment_id: "eq-rs4pro", item_name: "Gimbal RS 4 Pro + BG30 Grip", qty_default: 1, is_critical: true },
      { id: "kt-19", equipment_id: "eq-rs4pro", item_name: "Focus Pro Motor + Rod", qty_default: 1, is_critical: true },
      { id: "kt-20", equipment_id: "eq-rs4pro", item_name: "Quick Release Plate + Tripod", qty_default: 2, is_critical: true },
    ],
  },
];

export const DEMO_UNITS: EquipmentUnit[] = [
  { id: "unit-fx3-01", equipment_id: "eq-fx3", serial_number: "SN-FX3-24081", qr_code: "SK-FX3-001", status: "rented" },
  { id: "unit-fx3-02", equipment_id: "eq-fx3", serial_number: "SN-FX3-24082", qr_code: "SK-FX3-002", status: "available" },
  { id: "unit-gm-01", equipment_id: "eq-gm2470", serial_number: "SN-GM2470-1102", qr_code: "SK-GM-001", status: "available" },
  { id: "unit-gm-02", equipment_id: "eq-gm2470", serial_number: "SN-GM2470-1103", qr_code: "SK-GM-002", status: "maintenance" },
  { id: "unit-600d-01", equipment_id: "eq-600d", serial_number: "SN-AP600D-5091", qr_code: "SK-600D-001", status: "available" },
  { id: "unit-mkh-01", equipment_id: "eq-mkh416", serial_number: "SN-MKH416-7730", qr_code: "SK-MKH-001", status: "available" },
  { id: "unit-rs4-01", equipment_id: "eq-rs4pro", serial_number: "SN-RS4P-9012", qr_code: "SK-RS4-001", status: "available" },
];

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const DEMO_BOOKINGS: Booking[] = [
  {
    id: "bk-001",
    renter_id: "usr-renter-01",
    renter_name: "Nadia Kusuma",
    booking_code: "SK-261217-A101",
    start_at: offsetDate(-2),
    end_at: offsetDate(0), // Jatuh tempo hari ini
    status: "active",
    total_price: 2250000,
    deposit_total: 1500000,
    penalty_total: 0,
    notes: "Produksi dokumenter ruang pamer Jakarta Selatan.",
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    items: [
      {
        id: "bi-001",
        booking_id: "bk-001",
        equipment_id: "eq-fx3",
        unit_id: "unit-fx3-01",
        daily_rate_snapshot: 750000,
        subtotal: 2250000,
      },
    ],
    guarantee: {
      id: "gr-001",
      booking_id: "bk-001",
      guarantee_type: "internal_admin",
      guarantor_profile_id: "usr-admin-01",
      guarantor_name: "Dina Larasati",
      status: "verified",
      verified_by: "usr-admin-01",
      verified_by_name: "Dina Larasati",
      reason: "Klien repeat 4x tanpa insiden, dijamin dalam plafon admin.",
      verified_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  },
  {
    id: "bk-002",
    renter_id: "usr-renter-01",
    renter_name: "Nadia Kusuma",
    booking_code: "SK-261217-B204",
    start_at: offsetDate(1),
    end_at: offsetDate(3),
    status: "pending",
    total_price: 1650000,
    deposit_total: 1000000,
    penalty_total: 0,
    notes: "Syuting iklan produk kopi, butuh verifikasi jaminan dokumen.",
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    items: [
      {
        id: "bi-002",
        booking_id: "bk-002",
        equipment_id: "eq-600d",
        unit_id: "unit-600d-01",
        daily_rate_snapshot: 550000,
        subtotal: 1650000,
      },
    ],
    guarantee: {
      id: "gr-002",
      booking_id: "bk-002",
      guarantee_type: "document",
      doc_type: "KTP + PO Perusahaan",
      doc_storage_path: "guarantee-docs/bk-002/ktp-po-encrypted.jpg",
      status: "pending",
    },
  },
  {
    id: "bk-003",
    renter_id: "usr-renter-01",
    renter_name: "Nadia Kusuma",
    booking_code: "SK-261214-C309",
    start_at: offsetDate(-5),
    end_at: offsetDate(-3),
    status: "completed",
    total_price: 1200000,
    deposit_total: 800000,
    penalty_total: 0,
    notes: "Wawancara studio indoor.",
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
    items: [
      {
        id: "bi-003",
        booking_id: "bk-003",
        equipment_id: "eq-mkh416",
        unit_id: "unit-mkh-01",
        daily_rate_snapshot: 400000,
        subtotal: 1200000,
      },
    ],
    guarantee: {
      id: "gr-003",
      booking_id: "bk-003",
      guarantee_type: "deposit",
      status: "released",
      verified_by: "usr-admin-01",
      verified_by_name: "Dina Larasati",
      verified_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      released_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  },
];

export const DEMO_INSPECTIONS: QcInspection[] = [
  {
    id: "qc-001",
    booking_item_id: "bi-001",
    unit_id: "unit-fx3-01",
    inspector_id: "usr-qc-01",
    inspector_name: "Bima Pratama",
    type: "checkout",
    overall_condition: "good",
    signature_url: "Nadia Kusuma",
    notes: "Sensor bersih, 3 baterai penuh, XLR handle kencang.",
    captured_at_device: new Date(Date.now() - 86400000 * 2).toISOString(),
    synced_at_server: new Date(Date.now() - 86400000 * 2 + 4000).toISOString(),
    checklist: [
      { id: "qcr-1", inspection_id: "qc-001", item_name_snapshot: "Body Sony FX3 + Cap", expected_qty: 1, actual_qty: 1, condition: "ok" },
      { id: "qcr-2", inspection_id: "qc-001", item_name_snapshot: "XLR Top Handle Unit", expected_qty: 1, actual_qty: 1, condition: "ok" },
      { id: "qcr-3", inspection_id: "qc-001", item_name_snapshot: "Baterai NP-FZ100", expected_qty: 3, actual_qty: 3, condition: "ok" },
    ],
    photos: [
      {
        id: "qcp-1",
        inspection_id: "qc-001",
        storage_path:
          "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
        angle_label: "Tampak Depan & Mount",
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    ],
  },
  {
    id: "qc-002",
    booking_item_id: "bi-003",
    unit_id: "unit-mkh-01",
    inspector_id: "usr-qc-01",
    inspector_name: "Bima Pratama",
    type: "checkout",
    overall_condition: "good",
    signature_url: "Nadia Kusuma",
    notes: "Kapsul mic bersih, phantom power normal.",
    captured_at_device: new Date(Date.now() - 86400000 * 5).toISOString(),
    synced_at_server: new Date(Date.now() - 86400000 * 5 + 3000).toISOString(),
    checklist: [
      { id: "qcr-4", inspection_id: "qc-002", item_name_snapshot: "Mic Sennheiser MKH 416", expected_qty: 1, actual_qty: 1, condition: "ok" },
      { id: "qcr-5", inspection_id: "qc-002", item_name_snapshot: "Sound Devices MixPre-3 II", expected_qty: 1, actual_qty: 1, condition: "ok" },
    ],
    photos: [
      {
        id: "qcp-2",
        inspection_id: "qc-002",
        storage_path:
          "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=900&q=80",
        angle_label: "Set Audio Sebelum Sewa",
        created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
    ],
  },
  {
    id: "qc-003",
    booking_item_id: "bi-003",
    unit_id: "unit-mkh-01",
    inspector_id: "usr-qc-01",
    inspector_name: "Bima Pratama",
    type: "checkin",
    overall_condition: "good",
    signature_url: "Nadia Kusuma",
    notes: "Semua item lengkap dan berfungsi normal.",
    captured_at_device: new Date(Date.now() - 86400000 * 3).toISOString(),
    synced_at_server: new Date(Date.now() - 86400000 * 3 + 2500).toISOString(),
    checklist: [
      { id: "qcr-6", inspection_id: "qc-003", item_name_snapshot: "Mic Sennheiser MKH 416", expected_qty: 1, actual_qty: 1, condition: "ok" },
      { id: "qcr-7", inspection_id: "qc-003", item_name_snapshot: "Sound Devices MixPre-3 II", expected_qty: 1, actual_qty: 1, condition: "ok" },
    ],
    photos: [
      {
        id: "qcp-3",
        inspection_id: "qc-003",
        storage_path:
          "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=900&q=80",
        angle_label: "Set Audio Saat Kembali",
        created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
    ],
  },
];

export const DEMO_PAYMENTS: Payment[] = [
  {
    id: "pay-001",
    booking_id: "bk-001",
    type: "settlement",
    amount: 2250000,
    method: "Transfer BCA",
    status: "verified",
    proof_path: "qc-evidence/pay-001.jpg",
    verified_by: "usr-admin-01",
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "pay-002",
    booking_id: "bk-002",
    type: "dp",
    amount: 825000,
    method: "Transfer Mandiri",
    status: "pending",
    proof_path: "qc-evidence/pay-002.jpg",
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
];

export const DEMO_MAINTENANCE: MaintenanceLog[] = [
  {
    id: "mnt-001",
    unit_id: "unit-gm-02",
    issue_description: "Ring zoom terasa berat di rentang 50-70mm, perlu kalibrasi optik di service center.",
    repair_cost: 950000,
    status: "in_progress",
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];
