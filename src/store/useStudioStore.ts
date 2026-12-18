import { create } from "zustand";
import {
  DEMO_BOOKINGS,
  DEMO_CATEGORIES,
  DEMO_EQUIPMENTS,
  DEMO_INSPECTIONS,
  DEMO_MAINTENANCE,
  DEMO_PAYMENTS,
  DEMO_PROFILES,
  DEMO_UNITS,
} from "@/data/demoSeed";
import { localStorage } from "@/lib/storage";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { diffDaysInclusive } from "@/lib/format";
import type {
  Booking,
  Equipment,
  EquipmentCategory,
  EquipmentKitTemplate,
  EquipmentUnit,
  GuaranteeStatus,
  GuaranteeType,
  MaintenanceLog,
  MaintenanceStatus,
  OfflineQcQueueItem,
  OverallCondition,
  Payment,
  Profile,
  QcChecklistResult,
  QcInspection,
  QcType,
  UnitStatus,
  UserRole,
} from "@/types/database";

const STORAGE_KEY_STATE = "studiokit_state_v1";
const STORAGE_KEY_QUEUE = "studiokit_offline_qc_queue_v1";

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateBookingPayload {
  equipmentId: string;
  unitId: string;
  startAt: string;
  endAt: string;
  guaranteeType: GuaranteeType;
  externalName?: string;
  externalPhone?: string;
  docType?: string;
  docStoragePath?: string;
  notes?: string;
}

export interface SubmitQcPayload {
  bookingItemId: string;
  unitId: string;
  type: QcType;
  overallCondition: OverallCondition;
  signatureText: string;
  notes: string;
  checklist: Omit<QcChecklistResult, "id" | "inspection_id">[];
  photos: { storage_path: string; angle_label: string }[];
  forceOffline?: boolean;
}

export interface UpsertEquipmentPayload {
  id?: string;
  category_id: string;
  name: string;
  brand: string;
  daily_rate: number;
  deposit_amount: number;
  specs: Record<string, string>;
  thumbnail_url?: string;
  kit_templates: Omit<EquipmentKitTemplate, "id" | "equipment_id">[];
}

interface StudioState {
  hydrated: boolean;
  isDemoMode: boolean;
  simulatedOffline: boolean;
  sessionUser: Profile | null;

  profiles: Profile[];
  categories: EquipmentCategory[];
  equipments: Equipment[];
  units: EquipmentUnit[];
  bookings: Booking[];
  inspections: QcInspection[];
  payments: Payment[];
  maintenanceLogs: MaintenanceLog[];
  offlineQueue: OfflineQcQueueItem[];
  readNotificationIds: string[];

  bootstrap: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: (ids: string[]) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<ActionResult<Profile>>;
  registerAccount: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<ActionResult<Profile>>;
  switchDemoRole: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  setSimulatedOffline: (offline: boolean) => void;

  // Inventory CRUD
  upsertEquipment: (payload: UpsertEquipmentPayload) => Promise<ActionResult<Equipment>>;
  addUnit: (equipmentId: string, serialNumber: string, qrCode: string) => Promise<ActionResult<EquipmentUnit>>;
  updateUnitStatus: (unitId: string, status: UnitStatus) => Promise<ActionResult>;
  deleteUnit: (unitId: string) => Promise<ActionResult>;
  updateAdminGuaranteePolicy: (
    profileId: string,
    canGuarantee: boolean,
    limit: number
  ) => Promise<ActionResult>;

  // Booking & Anti Double-Booking
  isUnitAvailableForRange: (unitId: string, startAt: string, endAt: string) => boolean;
  createBooking: (payload: CreateBookingPayload) => Promise<ActionResult<Booking>>;

  // Guarantees & Payments
  getAdminActiveExposure: (adminId: string) => number;
  verifyGuarantee: (
    bookingId: string,
    decision: GuaranteeStatus,
    reason?: string,
    asInternalGuarantor?: boolean
  ) => Promise<ActionResult>;
  submitPaymentProof: (
    bookingId: string,
    amount: number,
    method: string,
    proofPath?: string
  ) => Promise<ActionResult>;
  verifyPayment: (paymentId: string, status: "verified" | "rejected") => Promise<ActionResult>;

  // QC & Offline Sync
  submitQcInspection: (payload: SubmitQcPayload) => Promise<ActionResult<{ queued: boolean; inspectionId?: string }>>;
  syncOfflineQueue: () => Promise<ActionResult<{ synced: number; failed: number }>>;

  // Maintenance
  updateMaintenanceStatus: (
    logId: string,
    status: MaintenanceStatus,
    repairCost?: number
  ) => Promise<ActionResult>;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const s1 = aStart.slice(0, 10);
  const e1 = aEnd.slice(0, 10);
  const s2 = bStart.slice(0, 10);
  const e2 = bEnd.slice(0, 10);
  return s1 <= e2 && s2 <= e1;
}

async function persistSnapshot(state: StudioState) {
  await localStorage.setJson(STORAGE_KEY_STATE, {
    sessionUserId: state.sessionUser?.id ?? null,
    profiles: state.profiles,
    categories: state.categories,
    equipments: state.equipments,
    units: state.units,
    bookings: state.bookings,
    inspections: state.inspections,
    payments: state.payments,
    maintenanceLogs: state.maintenanceLogs,
    readNotificationIds: state.readNotificationIds,
  });
  await localStorage.setJson(STORAGE_KEY_QUEUE, state.offlineQueue);
}

export const useStudioStore = create<StudioState>((set, get) => ({
  hydrated: false,
  isDemoMode: !isSupabaseConfigured,
  simulatedOffline: false,
  sessionUser: null,

  profiles: DEMO_PROFILES,
  categories: DEMO_CATEGORIES,
  equipments: DEMO_EQUIPMENTS,
  units: DEMO_UNITS,
  bookings: DEMO_BOOKINGS,
  inspections: DEMO_INSPECTIONS,
  payments: DEMO_PAYMENTS,
  maintenanceLogs: DEMO_MAINTENANCE,
  offlineQueue: [],
  readNotificationIds: [],

  bootstrap: async () => {
    const [savedState, savedQueue] = await Promise.all([
      localStorage.getJson<{
        sessionUserId?: string | null;
        profiles?: Profile[];
        categories?: EquipmentCategory[];
        equipments?: Equipment[];
        units?: EquipmentUnit[];
        bookings?: Booking[];
        inspections?: QcInspection[];
        payments?: Payment[];
        maintenanceLogs?: MaintenanceLog[];
        readNotificationIds?: string[];
      }>(STORAGE_KEY_STATE),
      localStorage.getJson<OfflineQcQueueItem[]>(STORAGE_KEY_QUEUE),
    ]);

    const profiles = savedState?.profiles?.length ? savedState.profiles : DEMO_PROFILES;
    let sessionUser: Profile | null = null;

    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .single();
        if (profileRow) {
          sessionUser = {
            id: profileRow.id,
            email: data.user.email ?? "",
            full_name: profileRow.full_name,
            phone: profileRow.phone ?? "",
            role: profileRow.role,
            can_guarantee: Boolean(profileRow.can_guarantee),
            guarantee_limit: Number(profileRow.guarantee_limit ?? 0),
            avatar_url: profileRow.avatar_url,
          };
        }
      }
    } else if (savedState?.sessionUserId) {
      sessionUser = profiles.find((p) => p.id === savedState.sessionUserId) ?? null;
    }

    set({
      hydrated: true,
      isDemoMode: !isSupabaseConfigured,
      sessionUser,
      profiles,
      categories: savedState?.categories?.length ? savedState.categories : DEMO_CATEGORIES,
      equipments: savedState?.equipments?.length ? savedState.equipments : DEMO_EQUIPMENTS,
      units: savedState?.units?.length ? savedState.units : DEMO_UNITS,
      bookings: savedState?.bookings?.length ? savedState.bookings : DEMO_BOOKINGS,
      inspections: savedState?.inspections?.length ? savedState.inspections : DEMO_INSPECTIONS,
      payments: savedState?.payments?.length ? savedState.payments : DEMO_PAYMENTS,
      maintenanceLogs: savedState?.maintenanceLogs?.length
        ? savedState.maintenanceLogs
        : DEMO_MAINTENANCE,
      offlineQueue: savedQueue ?? [],
      readNotificationIds: savedState?.readNotificationIds ?? [],
    });
  },

  markNotificationRead: async (id) => {
    if (get().readNotificationIds.includes(id)) return;
    set((s) => ({ readNotificationIds: [...s.readNotificationIds, id] }));
    await persistSnapshot(get());
  },

  markAllNotificationsRead: async (ids) => {
    set((s) => ({
      readNotificationIds: Array.from(new Set([...s.readNotificationIds, ...ids])),
    }));
    await persistSnapshot(get());
  },

  loginWithEmail: async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      return { ok: false, error: "Email dan kata sandi wajib diisi." };
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? "Login gagal." };
      }
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .single();
      const user: Profile = {
        id: data.user.id,
        email: data.user.email ?? cleanEmail,
        full_name: profileRow?.full_name ?? cleanEmail.split("@")[0],
        phone: profileRow?.phone ?? "",
        role: profileRow?.role ?? "renter",
        can_guarantee: Boolean(profileRow?.can_guarantee),
        guarantee_limit: Number(profileRow?.guarantee_limit ?? 0),
      };
      set({ sessionUser: user });
      return { ok: true, data: user };
    }

    const found = get().profiles.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!found) {
      return {
        ok: false,
        error: "Akun belum terdaftar. Gunakan akun demo atau daftar akun penyewa baru.",
      };
    }
    set({ sessionUser: found });
    await persistSnapshot(get());
    return { ok: true, data: found };
  },

  registerAccount: async ({ fullName, email, phone, password }) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !cleanEmail || password.length < 6) {
      return {
        ok: false,
        error: "Nama lengkap, email valid, dan kata sandi minimal 6 karakter wajib diisi.",
      };
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? "Pendaftaran gagal." };
      }
      const newProfile: Profile = {
        id: data.user.id,
        email: cleanEmail,
        full_name: fullName.trim(),
        phone: phone.trim(),
        role: "renter",
        can_guarantee: false,
        guarantee_limit: 0,
      };
      set({ sessionUser: newProfile });
      return { ok: true, data: newProfile };
    }

    if (get().profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: "Email sudah terdaftar di StudioKit." };
    }

    const newProfile: Profile = {
      id: makeId("usr"),
      email: cleanEmail,
      full_name: fullName.trim(),
      phone: phone.trim() || "-",
      role: "renter",
      can_guarantee: false,
      guarantee_limit: 0,
    };
    set((s) => ({
      profiles: [...s.profiles, newProfile],
      sessionUser: newProfile,
    }));
    await persistSnapshot(get());
    return { ok: true, data: newProfile };
  },

  switchDemoRole: async (role) => {
    const target = get().profiles.find((p) => p.role === role);
    if (!target) return;
    set({ sessionUser: target });
    await persistSnapshot(get());
  },

  logout: async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    set({ sessionUser: null });
    await persistSnapshot(get());
  },

  setSimulatedOffline: (offline) => set({ simulatedOffline: offline }),

  upsertEquipment: async (payload) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Hanya Owner atau Admin yang dapat mengelola katalog alat." };
    }
    if (!payload.name.trim() || !payload.brand.trim() || payload.daily_rate <= 0) {
      return { ok: false, error: "Nama alat, merek, dan tarif harian valid wajib diisi." };
    }

    const eqId = payload.id ?? makeId("eq");
    const nextEq: Equipment = {
      id: eqId,
      category_id: payload.category_id,
      name: payload.name.trim(),
      brand: payload.brand.trim(),
      daily_rate: payload.daily_rate,
      deposit_amount: payload.deposit_amount,
      specs: payload.specs,
      thumbnail_url: payload.thumbnail_url?.trim() || null,
      is_active: true,
      kit_templates: payload.kit_templates.map((kt, idx) => ({
        id: makeId(`kt-${idx}`),
        equipment_id: eqId,
        item_name: kt.item_name.trim(),
        qty_default: Math.max(1, kt.qty_default),
        is_critical: kt.is_critical,
      })),
    };

    set((s) => {
      const exists = s.equipments.some((e) => e.id === eqId);
      return {
        equipments: exists
          ? s.equipments.map((e) => (e.id === eqId ? nextEq : e))
          : [nextEq, ...s.equipments],
      };
    });
    await persistSnapshot(get());
    return { ok: true, data: nextEq };
  },

  addUnit: async (equipmentId, serialNumber, qrCode) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Hanya Owner atau Admin yang dapat menambah unit fisik." };
    }
    const cleanSerial = serialNumber.trim().toUpperCase();
    const cleanQr = qrCode.trim().toUpperCase();
    if (!cleanSerial || !cleanQr) {
      return { ok: false, error: "Nomor seri dan kode QR wajib diisi." };
    }
    if (get().units.some((u) => u.serial_number === cleanSerial || u.qr_code === cleanQr)) {
      return { ok: false, error: "Nomor seri atau kode QR sudah digunakan unit lain." };
    }

    const unit: EquipmentUnit = {
      id: makeId("unit"),
      equipment_id: equipmentId,
      serial_number: cleanSerial,
      qr_code: cleanQr,
      status: "available",
    };
    set((s) => ({ units: [...s.units, unit] }));
    await persistSnapshot(get());
    return { ok: true, data: unit };
  },

  updateUnitStatus: async (unitId, status) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Akses ditolak." };
    }
    set((s) => ({
      units: s.units.map((u) => (u.id === unitId ? { ...u, status } : u)),
    }));
    await persistSnapshot(get());
    return { ok: true };
  },

  deleteUnit: async (unitId) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Akses ditolak." };
    }
    const hasHistory = get().bookings.some((b) =>
      b.items.some((item) => item.unit_id === unitId)
    );
    if (hasHistory) {
      return {
        ok: false,
        error:
          "Unit memiliki riwayat transaksi sehingga tidak boleh dihapus permanen. Ubah status ke Nonaktif (retired).",
      };
    }
    set((s) => ({ units: s.units.filter((u) => u.id !== unitId) }));
    await persistSnapshot(get());
    return { ok: true };
  },

  updateAdminGuaranteePolicy: async (profileId, canGuarantee, limit) => {
    const user = get().sessionUser;
    if (!user || user.role !== "owner") {
      return { ok: false, error: "Hanya Owner yang dapat mengatur plafon penjamin admin." };
    }
    set((s) => ({
      profiles: s.profiles.map((p) =>
        p.id === profileId
          ? { ...p, can_guarantee: canGuarantee, guarantee_limit: Math.max(0, limit) }
          : p
      ),
    }));
    await persistSnapshot(get());
    return { ok: true };
  },

  isUnitAvailableForRange: (unitId, startAt, endAt) => {
    const unit = get().units.find((u) => u.id === unitId);
    if (!unit || unit.status === "maintenance" || unit.status === "retired") {
      return false;
    }
    const hasConflict = get().bookings.some((b) => {
      if (!["pending", "approved", "active"].includes(b.status)) return false;
      const usesUnit = b.items.some((i) => i.unit_id === unitId);
      if (!usesUnit) return false;
      return rangesOverlap(b.start_at, b.end_at, startAt, endAt);
    });
    return !hasConflict;
  },

  createBooking: async (payload) => {
    const user = get().sessionUser;
    if (!user) {
      return { ok: false, error: "Sesi belum aktif. Silakan masuk terlebih dahulu." };
    }
    if (payload.endAt < payload.startAt) {
      return { ok: false, error: "Tanggal kembali tidak boleh lebih awal dari tanggal mulai." };
    }

    const eq = get().equipments.find((e) => e.id === payload.equipmentId);
    const unit = get().units.find((u) => u.id === payload.unitId);
    if (!eq || !unit) {
      return { ok: false, error: "Alat atau unit fisik tidak ditemukan." };
    }

    // Anti Double-Booking Check (mirrors server RPC create_booking_with_lock)
    if (!get().isUnitAvailableForRange(payload.unitId, payload.startAt, payload.endAt)) {
      return {
        ok: false,
        error: `Unit ${unit.serial_number} bentrok dengan jadwal booking lain pada rentang tanggal tersebut.`,
      };
    }

    if (payload.guaranteeType === "external_person" && (!payload.externalName?.trim() || !payload.externalPhone?.trim())) {
      return { ok: false, error: "Nama dan nomor HP penjamin eksternal wajib diisi." };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc("create_booking_with_lock", {
        p_unit_ids: [payload.unitId],
        p_start_at: `${payload.startAt}T09:00:00Z`,
        p_end_at: `${payload.endAt}T18:00:00Z`,
        p_guarantee_type: payload.guaranteeType,
        p_external_name: payload.externalName ?? null,
        p_external_phone: payload.externalPhone ?? null,
        p_doc_type: payload.docType ?? null,
        p_doc_storage_path: payload.docStoragePath ?? null,
        p_notes: payload.notes ?? null,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    const days = diffDaysInclusive(payload.startAt, payload.endAt);
    const subtotal = eq.daily_rate * days;
    const bookingId = makeId("bk");
    const code = `SK-${payload.startAt.replace(/-/g, "").slice(2)}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const newBooking: Booking = {
      id: bookingId,
      renter_id: user.id,
      renter_name: user.full_name,
      booking_code: code,
      start_at: payload.startAt,
      end_at: payload.endAt,
      status: "pending",
      total_price: subtotal,
      deposit_total: payload.guaranteeType === "deposit" ? eq.deposit_amount : 0,
      penalty_total: 0,
      notes: payload.notes?.trim() || null,
      created_at: new Date().toISOString(),
      items: [
        {
          id: makeId("bi"),
          booking_id: bookingId,
          equipment_id: eq.id,
          unit_id: unit.id,
          daily_rate_snapshot: eq.daily_rate,
          subtotal,
        },
      ],
      guarantee: {
        id: makeId("gr"),
        booking_id: bookingId,
        guarantee_type: payload.guaranteeType,
        external_name: payload.externalName?.trim() || null,
        external_phone: payload.externalPhone?.trim() || null,
        doc_type: payload.docType ?? (payload.guaranteeType === "document" ? "KTP / SIM" : null),
        doc_storage_path: payload.docStoragePath ?? null,
        status: "pending",
      },
    };

    set((s) => ({ bookings: [newBooking, ...s.bookings] }));
    await persistSnapshot(get());
    return { ok: true, data: newBooking };
  },

  getAdminActiveExposure: (adminId) => {
    return get().bookings.reduce((sum, b) => {
      if (
        b.guarantee.guarantor_profile_id === adminId &&
        b.guarantee.status === "verified" &&
        ["approved", "active", "returned"].includes(b.status)
      ) {
        return sum + b.total_price + b.deposit_total;
      }
      return sum;
    }, 0);
  },

  verifyGuarantee: async (bookingId, decision, reason, asInternalGuarantor = false) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Hanya Owner atau Admin yang berwenang memverifikasi jaminan." };
    }

    const booking = get().bookings.find((b) => b.id === bookingId);
    if (!booking) {
      return { ok: false, error: "Transaksi booking tidak ditemukan." };
    }

    // PRD Rule: Anti Self-Approval
    if (user.role !== "owner" && booking.renter_id === user.id) {
      return {
        ok: false,
        error: "Self-approval ditolak: Admin dilarang menyetujui atau menjamin transaksi miliknya sendiri.",
      };
    }

    const isInternalGuarantee =
      booking.guarantee.guarantee_type === "internal_admin" || asInternalGuarantor;

    if (decision === "verified" && isInternalGuarantee) {
      const liveProfile = get().profiles.find((p) => p.id === user.id) ?? user;
      if (user.role !== "owner" && !liveProfile.can_guarantee) {
        return {
          ok: false,
          error: "Akun admin belum memiliki izin penjamin internal (can_guarantee = false).",
        };
      }
      const exposure = get().getAdminActiveExposure(user.id);
      const nextExposure = exposure + booking.total_price + booking.deposit_total;
      if (user.role !== "owner" && nextExposure > liveProfile.guarantee_limit) {
        return {
          ok: false,
          error: `Plafon penjamin admin terlampaui (batas Rp ${liveProfile.guarantee_limit.toLocaleString("id-ID")}). Minta Owner untuk melakukan override.`,
        };
      }
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc("verify_booking_guarantee", {
        p_booking_id: bookingId,
        p_decision: decision,
        p_reason: reason ?? null,
        p_as_internal_guarantor: asInternalGuarantor,
      });
      if (error) return { ok: false, error: error.message };
    }

    const nowIso = new Date().toISOString();
    set((s) => ({
      bookings: s.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        return {
          ...b,
          status:
            decision === "verified" && b.status === "pending"
              ? "approved"
              : decision === "rejected" && b.status === "pending"
                ? "cancelled"
                : b.status,
          guarantee: {
            ...b.guarantee,
            status: decision,
            verified_by: user.id,
            verified_by_name: user.full_name,
            guarantor_profile_id:
              decision === "verified" && isInternalGuarantee
                ? user.id
                : b.guarantee.guarantor_profile_id,
            guarantor_name:
              decision === "verified" && isInternalGuarantee
                ? user.full_name
                : b.guarantee.guarantor_name,
            reason: reason?.trim() || b.guarantee.reason,
            verified_at: decision === "verified" ? nowIso : b.guarantee.verified_at,
            released_at: decision === "released" ? nowIso : b.guarantee.released_at,
          },
        };
      }),
    }));
    await persistSnapshot(get());
    return { ok: true };
  },

  submitPaymentProof: async (bookingId, amount, method, proofPath) => {
    const user = get().sessionUser;
    if (!user) return { ok: false, error: "Autentikasi diperlukan." };
    const payment: Payment = {
      id: makeId("pay"),
      booking_id: bookingId,
      type: "settlement",
      amount,
      method,
      status: "pending",
      proof_path: proofPath ?? "qc-evidence/transfer-proof.jpg",
      created_at: new Date().toISOString(),
    };
    set((s) => ({ payments: [payment, ...s.payments] }));
    await persistSnapshot(get());
    return { ok: true };
  },

  verifyPayment: async (paymentId, status) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Hanya Owner atau Admin yang dapat memverifikasi pembayaran." };
    }
    set((s) => ({
      payments: s.payments.map((p) =>
        p.id === paymentId ? { ...p, status, verified_by: user.id } : p
      ),
    }));
    await persistSnapshot(get());
    return { ok: true };
  },

  submitQcInspection: async (payload) => {
    const user = get().sessionUser;
    if (!user || !["owner", "admin", "staff_qc"].includes(user.role)) {
      return { ok: false, error: "Hanya Staff QC, Admin, atau Owner yang dapat melakukan inspeksi QC." };
    }

    const booking = get().bookings.find((b) =>
      b.items.some((item) => item.id === payload.bookingItemId)
    );
    if (!booking) {
      return { ok: false, error: "Item booking tidak ditemukan." };
    }

    // PRD Gatekeeping QC: Checkout locked before guarantee is verified
    if (payload.type === "checkout" && booking.guarantee.status !== "verified") {
      return {
        ok: false,
        error: "Check-out terkunci: status jaminan harus Terverifikasi sebelum unit diserahkan.",
      };
    }

    if (!payload.signatureText.trim()) {
      return { ok: false, error: "Nama / tanda tangan penerima wajib diisi." };
    }

    const capturedAt = new Date().toISOString();
    const shouldQueueOffline = payload.forceOffline || get().simulatedOffline;

    if (shouldQueueOffline) {
      const queueItem: OfflineQcQueueItem = {
        id: makeId("offqc"),
        booking_item_id: payload.bookingItemId,
        unit_id: payload.unitId,
        type: payload.type,
        overall_condition: payload.overallCondition,
        signature_text: payload.signatureText.trim(),
        notes: payload.notes.trim(),
        captured_at_device: capturedAt,
        checklist: payload.checklist,
        photos: payload.photos,
        status: "queued",
      };
      set((s) => ({ offlineQueue: [queueItem, ...s.offlineQueue] }));
      await persistSnapshot(get());
      return { ok: true, data: { queued: true } };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc("submit_qc_inspection", {
        p_booking_item_id: payload.bookingItemId,
        p_type: payload.type,
        p_overall_condition: payload.overallCondition,
        p_signature_url: payload.signatureText.trim(),
        p_notes: payload.notes.trim(),
        p_captured_at_device: capturedAt,
        p_checklist: payload.checklist,
        p_photo_paths: payload.photos,
      });
      if (error) return { ok: false, error: error.message };
    }

    const inspectionId = makeId("qc");
    const syncedAt = new Date().toISOString();
    const hasDamageOrMissing =
      payload.overallCondition === "damaged" ||
      payload.checklist.some((c) => c.condition === "damaged" || c.condition === "missing");

    const newInspection: QcInspection = {
      id: inspectionId,
      booking_item_id: payload.bookingItemId,
      unit_id: payload.unitId,
      inspector_id: user.id,
      inspector_name: user.full_name,
      type: payload.type,
      overall_condition: payload.overallCondition,
      signature_url: payload.signatureText.trim(),
      notes: payload.notes.trim() || null,
      captured_at_device: capturedAt,
      synced_at_server: syncedAt,
      checklist: payload.checklist.map((c, idx) => ({
        ...c,
        id: makeId(`qcr-${idx}`),
        inspection_id: inspectionId,
      })),
      photos: payload.photos.map((p, idx) => ({
        id: makeId(`qcp-${idx}`),
        inspection_id: inspectionId,
        storage_path: p.storage_path,
        angle_label: p.angle_label,
        created_at: capturedAt,
      })),
    };

    set((s) => {
      const nextUnitStatus: UnitStatus =
        payload.type === "checkout"
          ? "rented"
          : hasDamageOrMissing
            ? "maintenance"
            : "available";

      const nextUnits = s.units.map((u) =>
        u.id === payload.unitId ? { ...u, status: nextUnitStatus } : u
      );

      const nextBookings = s.bookings.map((b) => {
        if (b.id !== booking.id) return b;
        if (payload.type === "checkout") {
          return { ...b, status: "active" as const };
        }
        return {
          ...b,
          status: hasDamageOrMissing ? ("returned" as const) : ("completed" as const),
          guarantee: hasDamageOrMissing
            ? b.guarantee
            : {
                ...b.guarantee,
                status: "released" as const,
                released_at: syncedAt,
              },
        };
      });

      const nextMaintenance =
        payload.type === "checkin" && hasDamageOrMissing
          ? [
              {
                id: makeId("mnt"),
                unit_id: payload.unitId,
                source_inspection_id: inspectionId,
                issue_description:
                  payload.notes.trim() ||
                  "Kerusakan atau kekurangan aksesori ditemukan saat QC check-in.",
                repair_cost: 0,
                status: "open" as const,
                created_at: syncedAt,
              },
              ...s.maintenanceLogs,
            ]
          : s.maintenanceLogs;

      return {
        inspections: [newInspection, ...s.inspections],
        units: nextUnits,
        bookings: nextBookings,
        maintenanceLogs: nextMaintenance,
      };
    });

    await persistSnapshot(get());
    return { ok: true, data: { queued: false, inspectionId } };
  },

  syncOfflineQueue: async () => {
    if (get().simulatedOffline) {
      return {
        ok: false,
        error: "Mode Offline masih aktif. Matikan simulasi offline untuk menyinkronkan antrean.",
      };
    }
    const queue = [...get().offlineQueue];
    if (queue.length === 0) {
      return { ok: true, data: { synced: 0, failed: 0 } };
    }

    let synced = 0;
    let failed = 0;
    const remaining: OfflineQcQueueItem[] = [];

    for (const item of queue) {
      const res = await get().submitQcInspection({
        bookingItemId: item.booking_item_id,
        unitId: item.unit_id,
        type: item.type,
        overallCondition: item.overall_condition,
        signatureText: item.signature_text,
        notes: item.notes,
        checklist: item.checklist,
        photos: item.photos,
        forceOffline: false,
      });
      if (res.ok) {
        synced += 1;
      } else {
        failed += 1;
        remaining.push({ ...item, status: "failed", error_message: res.error });
      }
    }

    set({ offlineQueue: remaining });
    await persistSnapshot(get());
    return { ok: true, data: { synced, failed } };
  },

  updateMaintenanceStatus: async (logId, status, repairCost) => {
    const user = get().sessionUser;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return { ok: false, error: "Hanya Owner atau Admin yang dapat memperbarui status servis." };
    }
    const targetLog = get().maintenanceLogs.find((m) => m.id === logId);
    if (!targetLog) return { ok: false, error: "Catatan maintenance tidak ditemukan." };

    set((s) => ({
      maintenanceLogs: s.maintenanceLogs.map((m) =>
        m.id === logId
          ? {
              ...m,
              status,
              repair_cost: repairCost !== undefined ? repairCost : m.repair_cost,
              resolved_at: status === "resolved" ? new Date().toISOString() : null,
            }
          : m
      ),
      units:
        status === "resolved"
          ? s.units.map((u) =>
              u.id === targetLog.unit_id ? { ...u, status: "available" } : u
            )
          : s.units,
    }));
    await persistSnapshot(get());
    return { ok: true };
  },
}));
