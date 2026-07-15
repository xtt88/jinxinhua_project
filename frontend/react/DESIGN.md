---
name: Merchant Core
colors:
  surface: '#fbf9f8'
  surface-dim: '#dbdad9'
  surface-bright: '#fbf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f3'
  surface-container: '#efeded'
  surface-container-high: '#e9e8e7'
  surface-container-highest: '#e4e2e2'
  on-surface: '#1b1c1c'
  on-surface-variant: '#424654'
  inverse-surface: '#303031'
  inverse-on-surface: '#f2f0f0'
  outline: '#737785'
  outline-variant: '#c2c6d6'
  surface-tint: '#0058cc'
  primary: '#0045a3'
  on-primary: '#ffffff'
  primary-container: '#005bd3'
  on-primary-container: '#d3deff'
  inverse-primary: '#b0c6ff'
  secondary: '#006c50'
  on-secondary: '#ffffff'
  secondary-container: '#8ff3cc'
  on-secondary-container: '#007054'
  tertiary: '#842d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#ac3d00'
  on-tertiary-container: '#ffd5c6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d9e2ff'
  primary-fixed-dim: '#b0c6ff'
  on-primary-fixed: '#001945'
  on-primary-fixed-variant: '#00419c'
  secondary-fixed: '#92f6cf'
  secondary-fixed-dim: '#75d9b3'
  on-secondary-fixed: '#002116'
  on-secondary-fixed-variant: '#00513c'
  tertiary-fixed: '#ffdbce'
  tertiary-fixed-dim: '#ffb599'
  on-tertiary-fixed: '#370e00'
  on-tertiary-fixed-variant: '#7f2b00'
  background: '#fbf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e2'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  sidebar-width: 240px
  container-max: 1280px
  gutter: 20px
---

## Brand & Style

The design system is engineered for high-utility B2B environments, specifically focusing on administrative efficiency and data clarity. The brand personality is **reliable, systematic, and transparent**, aiming to reduce cognitive load for users managing complex workflows.

The design style is **Corporate / Modern**, heavily influenced by functional minimalism. It prioritizes information density and legibility over decorative elements. The interface uses a "layer-on-layer" approach where the background is slightly recessed, and functional modules are elevated on white surfaces to create a clear mental model of the workspace.

## Colors

The palette is designed for prolonged professional use. 
- **Primary Blue (#005BD3):** Used exclusively for primary calls to action, focus states, and essential navigation indicators. 
- **Secondary Green (#008060):** Reserved for "Success" states and positive growth indicators, maintaining the merchant-centric DNA.
- **Grays:** A strict scale of neutrals is used to define hierarchy. `#F6F6F7` serves as the global canvas, while `#FFFFFF` is used for "cards" or "blocks" where action occurs.
- **Semantic Colors:** Status badges use a "soft background, dark text" pattern to ensure high legibility without overwhelming the data table view.

## Typography

This design system utilizes **Inter** for its exceptional legibility in data-heavy contexts and its neutral, professional tone. 

- **Language Support:** All styles are optimized for **Chinese (Simplified)**. When rendering Chinese characters, weights are slightly adjusted (avoiding weights below 400) to maintain stroke clarity.
- **Hierarchy:** We use a tight scale. Most administrative work happens at the `body-md` (14px) level. `label-md` is used for table headers and section titles in all-caps or high-contrast gray.
- **Alignment:** For mixed English/Chinese data tables, baseline alignment must be strictly monitored to ensure visual harmony between the two scripts.

## Layout & Spacing

The system follows a **Fixed-Fluid hybrid grid**. 
- **Sidebar:** A fixed vertical navigation bar (240px) anchors the left side of the viewport.
- **Canvas:** The main content area uses a fluid grid with a maximum container width of 1280px to prevent line lengths from becoming unreadable on ultra-wide monitors.
- **Rhythm:** An 8px linear scale is used for component spacing, while 4px (base) is used for tight internal element relationships (e.g., icon-to-text).
- **Mobile:** On mobile devices, the sidebar collapses into a hamburger menu, and horizontal page margins reduce from 32px to 16px.

## Elevation & Depth

Depth is communicated through **Tonal Layers** and extremely subtle **Ambient Shadows**.

1.  **Level 0 (Canvas):** `#F6F6F7` — The lowest layer, representing the background.
2.  **Level 1 (Card/Surface):** `#FFFFFF` with a 1px border of `#E3E3E3`. This is used for the primary content blocks.
3.  **Level 2 (Dropdowns/Modals):** `#FFFFFF` with a soft shadow: `0px 4px 12px rgba(0, 0, 0, 0.08)`.

Borders are the primary method of separation, ensuring the design remains "flat" and professional. Shadows are only used when an element physically overlays another.

## Shapes

The design system adopts a **Rounded** corner strategy (8px/0.5rem) to soften the professional aesthetic and make the interface feel modern and accessible.

- **Standard Components:** Buttons, Input fields, and Cards all share the 8px radius.
- **Small Components:** Checkboxes and Tags use a 4px radius (`rounded-sm`) to maintain visual balance at smaller scales.
- **Search Bars:** May use a fully pill-shaped radius (24px) to distinguish global search from standard form inputs.

## Components

- **Vertical Sidebar:** Items have a 14px font size. Active states use a subtle background tint of `#F1F1F1` and a 3px primary blue vertical "indicator" on the far left or right.
- **Data Tables:** Headers are `label-md` in medium gray. Rows feature a `#F9F9F9` hover state. Cell padding is fixed at 12px vertical to ensure high density.
- **Status Badges:** Compact pills with 12px bold text. Use high-contrast text against low-saturation backgrounds (e.g., Dark Green text on light green background).
- **Buttons:** 
    - *Primary:* Solid `#005BD3` with white text.
    - *Secondary:* White background with `#E3E3E3` border and `#303030` text.
- **Input Fields:** 1px border. On focus, the border changes to Primary Blue with a 2px "halo" (alpha-transparent blue).
- **Icon Buttons:** Clear ghost buttons that reveal a light gray circular background on hover.