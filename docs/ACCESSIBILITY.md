# RelayGrid Accessibility Guide (WCAG 2.1 AA + AAA High-Contrast)

## Implemented Standards

1. **Semantic Landmarks & Structure**
   - Document language set (`lang="en"`), single `<h1>` (`RELAYGRID`), logical heading order (`h1` -> `h2`).
   - Explicit landmarks: `<header aria-label="RelayGrid command bar">`, `<aside aria-label="Swarm console">`, `<main aria-label="Tactical map workspace">`, `<aside aria-label="Dispatch manifest inspector">`.
   - Native `<button>` for actions and `<a target="_blank" rel="noopener noreferrer">` for external Google Maps deep links.
   - Skip links (`Skip to map`, `Skip map`) visible on keyboard focus.

2. **Keyboard Navigation & Shortcuts**
   - Logical tab order: Command Bar -> Left Rail -> Tactical Map -> Dispatch Inspector.
   - Tactical map container is keyboard-focusable (`tabIndex={0}`, Leaflet `keyboard: true`: arrow keys pan, `+`/`-` zoom).
   - Modal dialogs (`OnboardSupplierModal`, `ShortcutsModal`) implement `role="dialog"`, `aria-modal="true"`, Tab/Shift+Tab focus trap, `Esc` dismissal, body scroll-lock, and focus restoration to the triggering control.
   - Global shortcuts (disabled when focus is inside form inputs) documented in the `?` modal: `F` (confirm + trigger flood), `O` (onboard supplier), `A` (approve dispatch), `H` (toggle AAA high-contrast), `1`/`2` (Command/Driver role), `?` (help).

3. **Live Regions & Screen Reader Announcements**
   - Swarm execution feed uses `aria-live="polite"` with `aria-relevant="additions"`.
   - Dedicated visually-hidden `role="status"` live announcer speaks major state transitions (`Flash flood simulation active`, `Relay plan ready`, `Dispatch approved`).
   - Inline form validation and API errors use `role="alert"` and `aria-describedby`.

4. **AAA High-Contrast Mode (`data-contrast="high"`)**
   - Target text contrast >= 7:1 (`#FFFFFF` on `#000000`, muted `#E6E6E6`, hazard `#FF6B6B`, warn `#FFD84D`, safe `#4DFF9A`).
   - Solid opaque black HUD dock (backdrop-blur and transparency removed), inner shadows removed, base font increased by 1px.
   - Map tile contrast/brightness filter (`brightness(1.25) contrast(1.15)`), thicker route strokes (`4.5px`), and diagonal SVG hatch pattern (`url(#rg-flood-hatch)`) on the flood polygon so hazard zones never rely on color alone.
   - Auto-initializes from `prefers-contrast: more` on first visit and persists to `localStorage`.

5. **Reduced Motion & Mobile Field Ergonomics**
   - Respects `prefers-reduced-motion: reduce` across CSS animations (marching ants, radar pulses, flood breathe, shimmer) and Framer Motion (`useReducedMotion`, instant KPI count-up).
   - Driver View uses >= 56px touch targets, high-contrast 2px borders, and >= 16px text.

## Manual Verification Checklist

- [ ] Press `Tab` from page load: verify `Skip to map` appears with 2px `#F8FAFC` outline.
- [ ] Press `?`: verify Keyboard Shortcuts dialog opens, traps focus, and closes on `Esc`.
- [ ] Press `H` (or toggle `HC` switch): verify `data-contrast="high"` on `<html>`, solid black HUD, hatched flood polygon, and thicker route lines.
- [ ] Open `+ Onboard Supplier`: submit empty form and verify `role="alert"` inline errors appear and remain associated via `aria-describedby`.
- [ ] Switch to Driver (`2`): verify 56px checklist buttons, Google Maps deep links, and keyboard focus rings.
- [ ] Enable OS "Reduce Motion": verify marching ants and radar rings stop animating and KPIs update immediately.
