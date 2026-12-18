import { GuaranteeBadge } from "@/components/guarantee/GuaranteeBadge";
import { BeforeAfterSlider } from "@/components/qc/BeforeAfterSlider";
import { DetailCardSkeleton } from "@/components/ui/ScreenSkeletons";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StateView } from "@/components/ui/StateView";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { useFocusSkeleton } from "@/hooks/useFocusSkeleton";
import { useHaptics } from "@/hooks/useHaptics";
import {
  formatDateTime,
  formatIDR,
  formatShortDate,
  getBookingStatusLabel,
} from "@/lib/format";
import { useStudioStore } from "@/store/useStudioStore";
import { colors, radius, spacing } from "@/theme/colors";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Receipt,
  ShieldCheck,
  XCircle,
} from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const haptics = useHaptics();
  const { user, canVerifyGuarantees, canInspectQc } = useAuth();
  const showSkeleton = useFocusSkeleton();

  const bookings = useStudioStore((s) => s.bookings);
  const equipments = useStudioStore((s) => s.equipments);
  const units = useStudioStore((s) => s.units);
  const inspections = useStudioStore((s) => s.inspections);
  const payments = useStudioStore((s) => s.payments);
  const verifyGuarantee = useStudioStore((s) => s.verifyGuarantee);
  const submitPaymentProof = useStudioStore((s) => s.submitPaymentProof);
  const verifyPayment = useStudioStore((s) => s.verifyPayment);

  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const booking = bookings.find((b) => b.id === id);

  if (showSkeleton) return <DetailCardSkeleton />;

  if (!booking || !user) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Detail Transaksi" showBack />
        <View style={styles.pad}>
          <StateView
            mode="error"
            title="Transaksi booking tidak ditemukan"
            description="Pastikan kode transaksi valid dan sesuai dengan hak akses akun Anda."
            actionLabel="Kembali ke Daftar Sewa"
            onAction={() => router.replace("/(tabs)/bookings")}
          />
        </View>
      </View>
    );
  }

  const firstItem = booking.items[0];
  const equipment = equipments.find((e) => e.id === firstItem?.equipment_id);
  const unit = units.find((u) => u.id === firstItem?.unit_id);
  const itemInspections = inspections.filter(
    (i) => i.booking_item_id === firstItem?.id
  );
  const checkoutQc = itemInspections.find((i) => i.type === "checkout");
  const checkinQc = itemInspections.find((i) => i.type === "checkin");
  const bookingPayments = payments.filter((p) => p.booking_id === booking.id);

  const checkoutPhoto = checkoutQc?.photos[0]?.storage_path;
  const checkinPhoto = checkinQc?.photos[0]?.storage_path;

  const isGuaranteeVerified = booking.guarantee.status === "verified";
  const isSelfBooking = user.role === "admin" && booking.renter_id === user.id;

  const handleGuaranteeAction = async (
    decision: "verified" | "rejected",
    asInternal = false
  ) => {
    setFeedback(null);
    const res = await verifyGuarantee(booking.id, decision, reason, asInternal);
    if (!res.ok) {
      haptics.error();
      setFeedback({ type: "err", text: res.error ?? "Gagal memverifikasi jaminan." });
      return;
    }
    haptics.success();
    setReason("");
    setFeedback({
      type: "ok",
      text:
        decision === "verified"
          ? "Jaminan terverifikasi. Tombol Check-out QC kini terbuka untuk Staff QC."
          : "Pengajuan jaminan ditolak dan booking dibatalkan.",
    });
  };

  const handleUploadPayment = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    const proof = !picked.canceled ? picked.assets[0]?.uri : undefined;
    const res = await submitPaymentProof(
      booking.id,
      booking.total_price,
      "Transfer Bank StudioKit",
      proof
    );
    if (res.ok) {
      haptics.success();
      setFeedback({ type: "ok", text: "Bukti pembayaran dikirim untuk verifikasi Admin." });
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={booking.booking_code}
        subtitle={`${equipment?.name ?? "Unit"} · ${unit?.serial_number ?? "-"}`}
        showBack
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Booking Overview */}
        <GlassCard variant="glass" radiusSize="xl">
          <View style={styles.stack}>
            <View style={styles.rowBetween}>
              <View style={styles.flex1}>
                <Text style={styles.renterLabel}>Penyewa</Text>
                <Text style={styles.renterName}>{booking.renter_name}</Text>
              </View>
              <StatusBadge
                label={getBookingStatusLabel(booking.status)}
                tone={
                  booking.status === "active"
                    ? "accent"
                    : booking.status === "approved" || booking.status === "completed"
                      ? "success"
                      : booking.status === "cancelled"
                        ? "danger"
                        : "warning"
                }
                showDot
              />
            </View>

            <View style={styles.metaGrid}>
              <View style={styles.metaCell}>
                <Text style={styles.metaKey}>Periode Sewa</Text>
                <Text style={styles.metaVal}>
                  {formatShortDate(booking.start_at)} s.d. {formatShortDate(booking.end_at)}
                </Text>
              </View>
              <View style={styles.metaCell}>
                <Text style={styles.metaKey}>Total Sewa</Text>
                <Text style={styles.metaAccent}>{formatIDR(booking.total_price)}</Text>
              </View>
            </View>

            {booking.notes ? (
              <Text style={styles.notesText}>Catatan: {booking.notes}</Text>
            ) : null}
          </View>
        </GlassCard>

        {/* Guarantee Governance Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Status Penjaminan</Text>
          <GuaranteeBadge guarantee={booking.guarantee} viewerRole={user.role} />

          {canVerifyGuarantees && booking.guarantee.status === "pending" ? (
            <GlassCard>
              <View style={styles.stack}>
                <Text style={styles.subTitle}>Verifikasi Jaminan (Owner / Admin)</Text>
                {isSelfBooking ? (
                  <View style={styles.warnBox}>
                    <Lock size={15} color={colors.danger} strokeWidth={1.9} />
                    <Text style={styles.warnText}>
                      Anti Self-Approval: Anda adalah penyewa transaksi ini. Minta Admin lain atau Owner untuk memverifikasi.
                    </Text>
                  </View>
                ) : null}
                <GlassInput
                  label="Catatan Audit / Alasan Verifikasi"
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Contoh: KTP & PO valid, klien langganan studio"
                />
                <View style={styles.btnRow}>
                  <GlassButton
                    label="Setujui Jaminan"
                    disabled={isSelfBooking}
                    compact
                    style={styles.flex1}
                    icon={<ShieldCheck size={16} color={colors.accentInk} strokeWidth={2} />}
                    onPress={() => handleGuaranteeAction("verified", false)}
                  />
                  <GlassButton
                    label="Tolak"
                    variant="danger"
                    disabled={isSelfBooking}
                    compact
                    icon={<XCircle size={16} color={colors.danger} strokeWidth={1.9} />}
                    onPress={() => handleGuaranteeAction("rejected", false)}
                  />
                </View>
                {booking.guarantee.guarantee_type !== "internal_admin" ? (
                  <GlassButton
                    label="Jamin sebagai Penjamin Internal Admin"
                    variant="accent"
                    disabled={isSelfBooking}
                    compact
                    onPress={() => handleGuaranteeAction("verified", true)}
                    fullWidth
                  />
                ) : null}
              </View>
            </GlassCard>
          ) : null}
        </View>

        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              feedback.type === "err" ? styles.feedbackErr : styles.feedbackOk,
            ]}
            accessibilityRole="alert"
          >
            <Text
              style={[
                styles.feedbackText,
                { color: feedback.type === "err" ? colors.danger : colors.success },
              ]}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        {/* QC Gatekeeping & Action Section */}
        {canInspectQc && firstItem ? (
          <GlassCard>
            <View style={styles.stack}>
              <Text style={styles.sectionTitle}>Gerbang Serah-Terima QC</Text>
              {!isGuaranteeVerified && booking.status === "pending" ? (
                <View style={styles.warnBox}>
                  <Lock size={16} color={colors.accentSoft} strokeWidth={1.9} />
                  <Text style={styles.lockText}>
                    Check-out terkunci sebel1um status jaminan menjadi Terverifikasi.
                  </Text>
                </View>
              ) : null}

              {booking.status === "approved" || booking.status === "pending" ? (
                <GlassButton
                  label={
                    isGuaranteeVerified
                      ? "Mulai Check-out QC"
                      : "Check-out Terkunci (Menunggu Jaminan)"
                  }
                  disabled={!isGuaranteeVerified}
                  onPress={() =>
                    router.push(`/qc/${firstItem.id}?type=checkout`)
                  }
                  icon={
                    isGuaranteeVerified ? (
                      <ClipboardCheck size={17} color={colors.accentInk} strokeWidth={2} />
                    ) : (
                      <Lock size={16} color={colors.accentInk} strokeWidth={2} />
                    )
                  }
                  fullWidth
                />
              ) : null}

              {booking.status === "active" ? (
                <GlassButton
                  label="Mulai Check-in Pengembalian QC"
                  onPress={() =>
                    router.push(`/qc/${firstItem.id}?type=checkin`)
                  }
                  icon={<ClipboardCheck size={17} color={colors.accentInk} strokeWidth={2} />}
                  fullWidth
                />
              ) : null}
            </View>
          </GlassCard>
        ) : null}

        {/* Before-After QC Photo Comparator (PRD Section 3.3 #6) */}
        {checkoutPhoto && checkinPhoto ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Perbandingan Kondisi Before-After QC</Text>
            <BeforeAfterSlider beforeUri={checkoutPhoto} afterUri={checkinPhoto} />
          </View>
        ) : null}

        {/* Payments Section */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Pembayaran</Text>
            {user.role === "renter" && booking.status !== "cancelled" ? (
              <GlassButton
                label="Unggah Bukti"
                variant="accent"
                compact
                onPress={handleUploadPayment}
                icon={<Receipt size={15} color={colors.accentSoft} strokeWidth={1.9} />}
              />
            ) : null}
          </View>

          {bookingPayments.length === 0 ? (
            <GlassCard>
              <Text style={styles.mutedText}>
                Belum ada bukti transfer diunggah untuk transaksi ini.
              </Text>
            </GlassCard>
          ) : (
            bookingPayments.map((pay) => (
              <GlassCard key={pay.id}>
                <View style={styles.stackSm}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.payAmount}>{formatIDR(pay.amount)}</Text>
                    <StatusBadge
                      label={
                        pay.status === "verified"
                          ? "Terverifikasi"
                          : pay.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"
                      }
                      tone={
                        pay.status === "verified"
                          ? "success"
                          : pay.status === "rejected"
                            ? "danger"
                            : "warning"
                      }
                    />
                  </View>
                  <Text style={styles.mutedText}>
                    {pay.method} · {formatDateTime(pay.created_at)}
                  </Text>
                  {canVerifyGuarantees && pay.status === "pending" ? (
                    <View style={styles.btnRow}>
                      <GlassButton
                        label="Verifikasi Bayar"
                        compact
                        style={styles.flex1}
                        icon={<CheckCircle2 size={15} color={colors.accentInk} strokeWidth={2} />}
                        onPress={() => {
                          haptics.success();
                          verifyPayment(pay.id, "verified");
                        }}
                      />
                      <GlassButton
                        label="Tolak"
                        variant="danger"
                        compact
                        onPress={() => {
                          haptics.error();
                          verifyPayment(pay.id, "rejected");
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              </GlassCard>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.base,
  },
  pad: {
    padding: spacing.xl,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.md,
  },
  stackSm: {
    gap: 6,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
  subTitle: {
    color: colors.textPrimary,
    fontSize: 14.5,
    fontWeight: "600",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  renterLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  renterName: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  metaGrid: {
    flexDirection: "row",
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  metaCell: {
    flex: 1,
    gap: 3,
  },
  metaKey: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  metaVal: {
    color: colors.textPrimary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  metaAccent: {
    color: colors.accentSoft,
    fontSize: 16,
    fontWeight: "700",
  },
  notesText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  warnBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningTint,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  warnText: {
    flex: 1,
    color: colors.danger,
    fontSize: 12.5,
    lineHeight: 18,
  },
  lockText: {
    flex: 1,
    color: colors.accentSoft,
    fontSize: 12.5,
    lineHeight: 18,
  },
  btnRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  feedbackBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  feedbackOk: {
    backgroundColor: colors.successTint,
    borderColor: colors.successBorder,
  },
  feedbackErr: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.dangerBorder,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
  },
  payAmount: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  mutedText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
