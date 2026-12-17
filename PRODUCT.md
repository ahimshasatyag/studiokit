# PRODUCT.md — StudioKit

## What StudioKit Is
StudioKit is a mobile production equipment rental, guarantor governance, and digital QC inspection app for camera, lens, lighting, audio, and grip rental studios (iOS & Android, Expo Router).

## Core Jobs to Be Done
1. **Prevent double booking per physical unit (`equipment_units`)** using server-side date-range locking.
2. **Eliminate return damage disputes** via timestamped check-out and check-in QC checklists, mandatory accessory statuses (`ok`, `missing`, `damaged`), compressed photo evidence, receiver signature, and interactive before-after comparison.
3. **Govern trust without full cash deposits (`booking_guarantees`)** across four guarantee types (`deposit`, `document`, `external_person`, `internal_admin`) with strict anti-self-approval, admin guarantee limits, and QC checkout gatekeeping.
4. **Keep field QC working offline** in basements/warehouses via local offline queue sync (`captured_at_device` vs `synced_at_server`).

## Roles & Sensitive Boundaries
- `owner`: Full inventory, guarantee limits, high-value overrides, maintenance, audit visibility.
- `admin`: Bookings, payment and guarantee verification, internal guarantor (if `can_guarantee = true` within `guarantee_limit`), strictly blocked from self-approval.
- `staff_qc`: QR scan, check-out/check-in QC checklist, photo capture, damage reporting. Never sees raw ID/KTP document images (sees verified/pending status only).
- `renter`: Browse catalog, check availability, request rental, submit payment proof and guarantee info, sign handover. Only accesses own bookings and profile.

## Operational Mode
- **Primary mode:** Operate (task-driven studio workflow tool).
- **Supabase integration:** Connects automatically when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are configured; falls back cleanly to a visibly labeled Local Demo Mode (`Mode Demo Lokal`) so all four roles and end-to-end flows can be tested immediately.
