import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Lock, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react-native";
import type { BookingGuarantee, UserRole } from "@/types/database";
import { colors, radius, spacing } from "@/theme/colors";
import { getGuaranteeStatusLabel, getGuaranteeTypeLabel } from "@/lib/format";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";

export interface GuaranteeBadgeProps {
  guarantee: BookingGuarantee;
  viewerRole: UserRole;
  compact?: boolean;
}

function getTone(status: BookingGuarantee["status"]): BadgeTone {
  switch (status) {
    case "verified":
      return "success";
    case "released":
      return "neutral";
    case "rejected":
      return "danger";
    case "pending":
      return "warning";
  }
}

export function GuaranteeBadge({
  guarantee,
  viewerRole,
  compact = false,
}: GuaranteeBadgeProps) {
  // PRD Privacy Guard: staff_qc never sees sensitive KTP/document paths or external phone numbers
  const canInspectSensitive = viewerRole === "owner" || viewerRole === "admin";

  if (compact) {
    return (
      <StatusBadge
        label={getGuaranteeStatusLabel(guarantee.status)}
        tone={getTone(guarantee.status)}
        showDot
      />
    );
  }

  const StatusIcon =
    guarantee.status === "verified" || guarantee.status === "released"
      ? ShieldCheck
      : guarantee.status === "rejected"
        ? ShieldX
        : ShieldAlert;

  const iconColor =
    guarantee.status === "verified"
      ? colors.success
      : guarantee.status === "rejected"
        ? colors.danger
        : colors.accentSoft;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <StatusIcon size={18} color={iconColor} strokeWidth={1.85} />
          <Text style={styles.typeLabel}>
            {getGuaranteeTypeLabel(guarantee.guarantee_type)}
          </Text>
        </View>
        <StatusBadge
          label={getGuaranteeStatusLabel(guarantee.status)}
          tone={getTone(guarantee.status)}
          showDot
        />
      </View>

      {canInspectSensitive ? (
        <View style={styles.metaBlock}>
          {guarantee.guarantee_type === "external_person" && guarantee.external_name ? (
            <Text style={styles.metaText}>
              Penjamin: {guarantee.external_name} ({guarantee.external_phone || "-"})
            </Text>
          ) : null}
          {guarantee.guarantee_type === "internal_admin" && guarantee.guarantor_name ? (
            <Text style={styles.metaText}>
              Penjamin internal: {guarantee.guarantor_name}
            </Text>
          ) : null}
          {guarantee.guarantee_type === "document" ? (
            <Text style={styles.metaText}>
              Dokumen ({guarantee.doc_type ?? "KTP"}):{" "}
              {guarantee.doc_storage_path ? "Tersimpan di bucket private" : "Belum diunggah"}
            </Text>
          ) : null}
          {guarantee.verified_by_name ? (
            <Text style={styles.metaSub}>
              Diverifikasi oleh {guarantee.verified_by_name}
            </Text>
          ) : null}
          {guarantee.reason ? (
            <Text style={styles.metaSub}>Catatan: {guarantee.reason}</Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.restrictedRow}>
          <Lock size={13} color={colors.textMuted} strokeWidth={1.8} />
          <Text style={styles.restrictedText}>
            Dokumen jaminan bersifat rahasia (khusus Owner/Admin). QC hanya memverifikasi status.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexShrink: 1,
  },
  typeLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  metaBlock: {
    gap: 3,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  metaSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
  restrictedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  restrictedText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
});
