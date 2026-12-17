# DESIGN.md — StudioKit (Japandi Glassmorphism)

## Aesthetic Direction
**Japandi Glassmorphism (Controlled Dose):** Japanese *Ma* (generous breathing room, quiet hierarchy, zero decorative noise) combined with dark studio gallery contrast and restrained frosted glass on focal layers only.

## Palette & Contrast Verification (WCAG AA)
- `base` (`#000000`): Pure studio canvas. Keeps camera/lighting gear photography and burnt-orange status signals unmistakable in dim studio/warehouse environments.
- `surface` (`#E0E0E0`): Primary ink and active icon color (15.9:1 on `#000000`).
- `textSecondary` (`rgba(224,224,224,0.68)`): Secondary metadata and timestamps (>6.5:1 on `#000000`, >5.5:1 on card fills).
- `accent` (`#D4581C`): Primary action CTA and active status indicator. Paired with `#000000` ink on solid CTA buttons (5.2:1 WCAG AA).
- `accentSoft` (`#FF935E`): Soft highlight, active border focus, scan reticle, and trend/warning emphasis (9.4:1 on `#000000`).
- `glassFill` (`rgba(224,224,224,0.07)`) & `glassBorder` (`rgba(224,224,224,0.14)`): Matte-translucent structural cards.
- `danger` (`#E5484D`): Critical damage / overdue indicator.
- `success` (`#4ADE80`): Clean/verified status dot paired with explicit text label (never color alone).

## Purpose-Gate Decisions (Antislop R-31)
- **Dark canvas (R-21):** Physical use context is dim equipment warehouses, studios, and film sets; pure black prevents screen glare and keeps equipment photos accurate.
- **Controlled Glassmorphism (R-10):** `expo-blur` (`BlurView`) is reserved for focal layers only (floating bottom tab bar, primary hero summary card, and modal sheets). Secondary list rows and form fields use flat translucent matte surfaces (`rgba(224,224,224,0.07)`) so foreground hierarchy stays crisp and scrolling stays 60fps.
- **Border Radius Hierarchy (R-11):** Cards use `20px` (`2xl`), hero/floating tab containers use `28px` (`3xl`), inputs and action buttons use `14px`, compact status tags use `8px` (never uniform pills everywhere).
- **Icons (R-04):** Consistent 1.75px stroke `lucide-react-native` icons matched to studio equipment, QR scanning, checklists, and security roles. Zero emoji used as UI icons.
- **Copywriting (R-02, R-15, R-16):** Direct Indonesian studio terminology, action-specific button labels ("Ajukan Sewa", "Verifikasi Jaminan", "Mulai Check-out QC"), zero em dashes in UI copy, zero fabricated stats or testimonials.
- **Motion (R-19):** Purposeful 150-250ms Reanimated v4 transitions: splash scale settle, light press scale (`0.98`) + haptic tap, QR scan reticle sweep while camera is active, and draggable Before-After QC photo comparator. No decorative endless pulsing dots.
