import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShimmerSkeleton } from "@/components/ui/ShimmerSkeleton";

function HeaderSkeleton({
  showBack = false,
  showRight = true,
}: {
  showBack?: boolean;
  showRight?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="px-5 pb-4 flex-row items-center justify-between gap-3"
      style={{ paddingTop: Math.max(insets.top, 14) + 10 }}
    >
      {showBack ? (
        <ShimmerSkeleton width={42} height={42} borderRadius={14} />
      ) : null}
      <View className="flex-1 gap-2">
        <ShimmerSkeleton width="52%" height={22} borderRadius={8} />
        <ShimmerSkeleton width="38%" height={13} borderRadius={6} />
      </View>
      {showRight ? (
        <ShimmerSkeleton width={44} height={44} borderRadius={14} />
      ) : null}
    </View>
  );
}

/**
 * 1. Dashboard / Beranda Skeleton (Owner, Admin, Staff QC, Renter)
 */
export function DashboardSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-base"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: Math.max(insets.top, 16) + 12,
        paddingBottom: 120,
        gap: 20,
      }}
    >
      {/* Header */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-2">
          <ShimmerSkeleton width="55%" height={24} borderRadius={8} />
          <View className="flex-row gap-2">
            <ShimmerSkeleton width={76} height={22} borderRadius={11} />
            <ShimmerSkeleton width={82} height={22} borderRadius={11} />
          </View>
        </View>
        <ShimmerSkeleton width={44} height={44} borderRadius={22} />
      </View>

      {/* Primary Hero / KPI Card */}
      <View className="rounded-3xl bg-surface/[0.05] border border-surface/[0.1] p-5 gap-4">
        <ShimmerSkeleton width="42%" height={13} borderRadius={6} />
        <ShimmerSkeleton width="68%" height={30} borderRadius={10} />
        <ShimmerSkeleton width="58%" height={13} borderRadius={6} />
        <View className="flex-row gap-2.5 pt-1">
          <ShimmerSkeleton width="48%" height={42} borderRadius={14} />
          <ShimmerSkeleton width="48%" height={42} borderRadius={14} />
        </View>
      </View>

      {/* 4-cell KPI strip */}
      <View className="flex-row gap-2">
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="flex-1 rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-3 items-center gap-1.5"
          >
            <ShimmerSkeleton width={28} height={18} borderRadius={6} />
            <ShimmerSkeleton width={44} height={11} borderRadius={5} />
          </View>
        ))}
      </View>

      {/* List Section */}
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <ShimmerSkeleton width={136} height={18} borderRadius={7} />
          <ShimmerSkeleton width={72} height={14} borderRadius={6} />
        </View>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
          >
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 gap-1.5">
                <ShimmerSkeleton width="35%" height={12} borderRadius={5} />
                <ShimmerSkeleton width="72%" height={16} borderRadius={7} />
              </View>
              <ShimmerSkeleton width={76} height={24} borderRadius={12} />
            </View>
            <ShimmerSkeleton width="54%" height={12} borderRadius={5} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/**
 * 2. Renter Catalog Skeleton (Hero Banner + Curved Sheet + Seam Search + Cards)
 */
export function CatalogSkeleton() {
  return (
    <View className="flex-1 bg-base">
      <ShimmerSkeleton width="100%" height={224} borderRadius={0} />
      <View className="-mt-8 flex-1 rounded-t-[32px] bg-base px-5 pt-11 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-3 flex-row gap-3"
          >
            <ShimmerSkeleton width={92} height={92} borderRadius={14} />
            <View className="flex-1 justify-between py-0.5">
              <View className="flex-row items-center justify-between gap-2">
                <ShimmerSkeleton width="46%" height={12} borderRadius={5} />
                <ShimmerSkeleton width={68} height={20} borderRadius={10} />
              </View>
              <ShimmerSkeleton width="82%" height={16} borderRadius={6} />
              <ShimmerSkeleton width="52%" height={15} borderRadius={6} />
              <ShimmerSkeleton width="66%" height={11} borderRadius={5} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * 3. Admin Catalog Skeleton (Header + KPI + Search/Filter + Model Cards w/ Unit Chips)
 */
export function AdminCatalogSkeleton() {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton />
      <View className="px-5 gap-3">
        <View className="flex-row gap-2">
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              className="flex-1 rounded-2xl bg-surface/[0.05] border border-surface/[0.1] py-2.5 items-center gap-1.5"
            >
              <ShimmerSkeleton width={26} height={16} borderRadius={6} />
              <ShimmerSkeleton width={40} height={10} borderRadius={4} />
            </View>
          ))}
        </View>

        <View className="flex-row gap-2">
          <ShimmerSkeleton width="84%" height={48} borderRadius={16} />
          <ShimmerSkeleton width={48} height={48} borderRadius={16} />
        </View>

        {[0, 1, 2].map((i) => (
          <View
            key={i}
            className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
          >
            <View className="flex-row gap-3">
              <ShimmerSkeleton width={76} height={76} borderRadius={14} />
              <View className="flex-1 justify-between">
                <ShimmerSkeleton width="48%" height={12} borderRadius={5} />
                <ShimmerSkeleton width="78%" height={16} borderRadius={6} />
                <ShimmerSkeleton width="62%" height={14} borderRadius={6} />
              </View>
            </View>
            <View className="flex-row gap-2 pt-2 border-t border-surface/[0.08]">
              <ShimmerSkeleton width={116} height={28} borderRadius={10} />
              <ShimmerSkeleton width={116} height={28} borderRadius={10} />
            </View>
            <View className="flex-row gap-2 pt-1">
              <ShimmerSkeleton width="42%" height={40} borderRadius={12} />
              <ShimmerSkeleton width="42%" height={40} borderRadius={12} />
              <ShimmerSkeleton width={40} height={40} borderRadius={12} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * 4. Inventory Skeleton (Header + KPI + Smooth Tabs + Search/Filter + Unit Cards)
 */
export function InventorySkeleton() {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton />
      <View className="px-5 gap-3">
        <View className="flex-row gap-2">
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              className="flex-1 rounded-2xl bg-surface/[0.05] border border-surface/[0.1] py-2.5 items-center gap-1.5"
            >
              <ShimmerSkeleton width={26} height={16} borderRadius={6} />
              <ShimmerSkeleton width={42} height={10} borderRadius={4} />
            </View>
          ))}
        </View>

        <ShimmerSkeleton width="100%" height={44} borderRadius={14} />

        <View className="flex-row gap-2">
          <ShimmerSkeleton width="84%" height={48} borderRadius={16} />
          <ShimmerSkeleton width={48} height={48} borderRadius={16} />
        </View>

        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
          >
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 gap-1.5">
                <ShimmerSkeleton width="46%" height={12} borderRadius={5} />
                <ShimmerSkeleton width="68%" height={16} borderRadius={6} />
              </View>
              <ShimmerSkeleton width={74} height={24} borderRadius={12} />
            </View>
            <View className="flex-row items-center justify-between pt-2 border-t border-surface/[0.08]">
              <ShimmerSkeleton width="42%" height={12} borderRadius={5} />
              <ShimmerSkeleton width={78} height={30} borderRadius={10} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * 5. Generic List Screen Skeleton (Bookings, Admin Bookings, QC Queue, Transactions, Maintenance, Notifications)
 */
export function ListScreenSkeleton({
  showBack = false,
  showKpi = false,
  showSearch = true,
  cardCount = 4,
}: {
  showBack?: boolean;
  showKpi?: boolean;
  showSearch?: boolean;
  cardCount?: number;
}) {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton showBack={showBack} showRight={!showBack} />
      <View className="px-5 gap-3">
        {showKpi ? (
          <View className="flex-row gap-2">
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                className="flex-1 rounded-2xl bg-surface/[0.05] border border-surface/[0.1] py-2.5 items-center gap-1.5"
              >
                <ShimmerSkeleton width={28} height={16} borderRadius={6} />
                <ShimmerSkeleton width={42} height={10} borderRadius={4} />
              </View>
            ))}
          </View>
        ) : null}

        {showSearch ? (
          <View className="flex-row gap-2">
            <ShimmerSkeleton width="84%" height={48} borderRadius={16} />
            <ShimmerSkeleton width={48} height={48} borderRadius={16} />
          </View>
        ) : null}

        {Array.from({ length: cardCount }).map((_, i) => (
          <View
            key={i}
            className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
          >
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1 gap-1.5">
                <ShimmerSkeleton width="38%" height={12} borderRadius={5} />
                <ShimmerSkeleton width="76%" height={16} borderRadius={6} />
                <ShimmerSkeleton width="54%" height={12} borderRadius={5} />
              </View>
              <ShimmerSkeleton width={76} height={24} borderRadius={12} />
            </View>
            <View className="flex-row items-center justify-between pt-2.5 border-t border-surface/[0.08]">
              <ShimmerSkeleton width="44%" height={13} borderRadius={5} />
              <ShimmerSkeleton width="28%" height={15} borderRadius={6} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * 6. Categories 2-Column Grid Skeleton
 */
export function CategoriesSkeleton() {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton showBack showRight={false} />
      <View className="px-5 gap-3">
        {[0, 1, 2].map((row) => (
          <View key={row} className="flex-row gap-3">
            {[0, 1].map((col) => (
              <View
                key={col}
                className="flex-1 rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
              >
                <ShimmerSkeleton width={44} height={44} borderRadius={14} />
                <ShimmerSkeleton width="72%" height={16} borderRadius={6} />
                <ShimmerSkeleton width="48%" height={12} borderRadius={5} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * 7. Equipment Detail Skeleton (Hero + Single Unified Card + Sticky Dock)
 */
export function EquipmentDetailSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-base">
      <ShimmerSkeleton width="100%" height={292} borderRadius={0} />
      <View className="-mt-7 flex-1 rounded-t-[32px] bg-base px-5 pt-6">
        <View className="rounded-3xl bg-surface/[0.05] border border-surface/[0.1] p-5 gap-5">
          <View className="gap-2">
            <ShimmerSkeleton width="42%" height={13} borderRadius={5} />
            <ShimmerSkeleton width="78%" height={24} borderRadius={8} />
            <ShimmerSkeleton width="88%" height={13} borderRadius={5} />
          </View>

          <ShimmerSkeleton width="100%" height={44} borderRadius={14} />

          <View className="gap-3 pt-2 border-t border-surface/[0.08]">
            {[0, 1, 2, 3].map((i) => (
              <View key={i} className="flex-row items-center justify-between">
                <ShimmerSkeleton width="32%" height={13} borderRadius={5} />
                <ShimmerSkeleton width="46%" height={13} borderRadius={5} />
              </View>
            ))}
          </View>
        </View>
      </View>

      <View
        className="absolute left-0 right-0 bottom-0 bg-[#0A0A0A] border-t border-surface/[0.12] px-5 pt-3.5 flex-row items-center gap-4"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <View className="gap-1.5">
          <ShimmerSkeleton width={60} height={11} borderRadius={4} />
          <ShimmerSkeleton width={110} height={20} borderRadius={6} />
        </View>
        <View className="flex-1">
          <ShimmerSkeleton width="100%" height={48} borderRadius={16} />
        </View>
      </View>
    </View>
  );
}

/**
 * 8. Unified Single-Card Detail Skeleton (Booking Detail & Unit Detail)
 */
export function DetailCardSkeleton() {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton showBack showRight={false} />
      <View className="px-5">
        <View className="rounded-3xl bg-surface/[0.05] border border-surface/[0.1] p-5 gap-5">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1 gap-2">
              <ShimmerSkeleton width="30%" height={12} borderRadius={5} />
              <ShimmerSkeleton width="66%" height={20} borderRadius={7} />
            </View>
            <ShimmerSkeleton width={84} height={26} borderRadius={13} />
          </View>

          <View className="flex-row gap-4 pt-3 border-t border-surface/[0.08]">
            <View className="flex-1 gap-1.5">
              <ShimmerSkeleton width="55%" height={11} borderRadius={4} />
              <ShimmerSkeleton width="85%" height={15} borderRadius={6} />
            </View>
            <View className="flex-1 gap-1.5">
              <ShimmerSkeleton width="48%" height={11} borderRadius={4} />
              <ShimmerSkeleton width="78%" height={16} borderRadius={6} />
            </View>
          </View>

          <View className="gap-3 pt-4 border-t border-surface/[0.08]">
            <ShimmerSkeleton width="46%" height={15} borderRadius={6} />
            <ShimmerSkeleton width="100%" height={64} borderRadius={14} />
          </View>

          <View className="gap-3 pt-4 border-t border-surface/[0.08]">
            <ShimmerSkeleton width="50%" height={15} borderRadius={6} />
            <ShimmerSkeleton width="100%" height={48} borderRadius={14} />
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * 9. Form Screen Skeleton (Equipment Form, Create Booking, QC Inspection)
 */
export function FormScreenSkeleton({ showTabs = false }: { showTabs?: boolean }) {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton showBack showRight={false} />
      <View className="px-5 gap-3">
        {showTabs ? (
          <ShimmerSkeleton width="100%" height={44} borderRadius={14} />
        ) : null}

        <View className="rounded-3xl bg-surface/[0.05] border border-surface/[0.1] p-5 gap-5">
          <ShimmerSkeleton width="46%" height={16} borderRadius={6} />
          {[0, 1, 2, 3].map((i) => (
            <View key={i} className="gap-2">
              <ShimmerSkeleton width="34%" height={12} borderRadius={5} />
              <ShimmerSkeleton width="100%" height={48} borderRadius={14} />
            </View>
          ))}
          <ShimmerSkeleton width="100%" height={48} borderRadius={16} />
        </View>
      </View>
    </View>
  );
}

/**
 * 10. Profile Screen Skeleton
 */
export function ProfileSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 bg-base px-5 gap-5"
      style={{ paddingTop: Math.max(insets.top, 16) + 14 }}
    >
      {/* Avatar & Identity Card */}
      <View className="rounded-3xl bg-surface/[0.05] border border-surface/[0.1] p-4 flex-row items-center gap-3.5">
        <ShimmerSkeleton width={56} height={56} borderRadius={28} />
        <View className="flex-1 gap-2">
          <ShimmerSkeleton width="58%" height={18} borderRadius={7} />
          <ShimmerSkeleton width="74%" height={13} borderRadius={5} />
        </View>
      </View>

      {/* Settings Groups */}
      {[4, 3].map((rows, groupIdx) => (
        <View key={groupIdx} className="gap-2.5">
          <ShimmerSkeleton width={92} height={13} borderRadius={5} />
          <View className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] overflow-hidden">
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <View
                key={rowIdx}
                className={[
                  "flex-row items-center justify-between px-4 py-4",
                  rowIdx > 0 ? "border-t border-surface/[0.08]" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <View className="flex-row items-center gap-3">
                  <ShimmerSkeleton width={22} height={22} borderRadius={6} />
                  <ShimmerSkeleton width={132} height={14} borderRadius={6} />
                </View>
                <ShimmerSkeleton width={18} height={18} borderRadius={6} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * 11. QR Scanner Screen Skeleton
 */
export function ScanSkeleton() {
  return (
    <View className="flex-1 bg-base">
      <HeaderSkeleton showRight={false} />
      <View className="px-5 gap-4">
        <ShimmerSkeleton width="100%" height={240} borderRadius={24} />
        <View className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3">
          <ShimmerSkeleton width="48%" height={15} borderRadius={6} />
          <ShimmerSkeleton width="100%" height={48} borderRadius={14} />
          <ShimmerSkeleton width="100%" height={44} borderRadius={14} />
        </View>
      </View>
    </View>
  );
}

/**
 * 12. In-Screen Tab Content Skeleton (used when switching segmented tabs)
 */
export function TabPanelSkeleton({
  variant = "list",
  count = 3,
}: {
  variant?: "list" | "form" | "detail" | "calendar";
  count?: number;
}) {
  if (variant === "form") {
    return (
      <View className="gap-4">
        <ShimmerSkeleton width="44%" height={16} borderRadius={6} />
        {Array.from({ length: count }).map((_, i) => (
          <View key={i} className="gap-2">
            <ShimmerSkeleton width="32%" height={12} borderRadius={5} />
            <ShimmerSkeleton width="100%" height={46} borderRadius={14} />
          </View>
        ))}
      </View>
    );
  }

  if (variant === "calendar") {
    return (
      <View className="gap-3 pt-2">
        <View className="flex-row items-center justify-between">
          <ShimmerSkeleton width={28} height={28} borderRadius={8} />
          <ShimmerSkeleton width={120} height={18} borderRadius={6} />
          <ShimmerSkeleton width={28} height={28} borderRadius={8} />
        </View>
        <ShimmerSkeleton width="100%" height={220} borderRadius={16} />
      </View>
    );
  }

  if (variant === "detail") {
    return (
      <View className="gap-3 pt-2">
        {Array.from({ length: count }).map((_, i) => (
          <View
            key={i}
            className="flex-row items-center justify-between py-2 border-t border-surface/[0.08]"
          >
            <ShimmerSkeleton width="36%" height={13} borderRadius={5} />
            <ShimmerSkeleton width="44%" height={14} borderRadius={5} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View className="gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          className="rounded-2xl bg-surface/[0.05] border border-surface/[0.1] p-4 gap-3"
        >
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1.5">
              <ShimmerSkeleton width="38%" height={12} borderRadius={5} />
              <ShimmerSkeleton width="74%" height={16} borderRadius={6} />
            </View>
            <ShimmerSkeleton width={74} height={24} borderRadius={12} />
          </View>
          <ShimmerSkeleton width="56%" height={12} borderRadius={5} />
        </View>
      ))}
    </View>
  );
}
