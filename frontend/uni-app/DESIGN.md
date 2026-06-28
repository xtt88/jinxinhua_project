---
name: Minimal Commerce System
colors:
  surface: '#fbf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fbf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae8e7'
  surface-container-highest: '#e4e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#414755'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0f0'
  outline: '#717786'
  outline-variant: '#c1c6d7'
  surface-tint: '#005bc1'
  primary: '#0058bc'
  on-primary: '#ffffff'
  primary-container: '#0070eb'
  on-primary-container: '#fefcff'
  inverse-primary: '#adc6ff'
  secondary: '#bb000f'
  on-secondary: '#ffffff'
  secondary-container: '#e32322'
  on-secondary-container: '#fffbff'
  tertiary: '#9e3d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#c64f00'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a41'
  on-primary-fixed-variant: '#004493'
  secondary-fixed: '#ffdad5'
  secondary-fixed-dim: '#ffb4aa'
  on-secondary-fixed: '#410002'
  on-secondary-fixed-variant: '#930009'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb595'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7c2e00'
  background: '#fbf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e1'
typography:
  nav-title:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  category-active:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  category-inactive:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  section-header:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  product-title:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  price-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 24px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  sidebar-width: 88px
  container-padding: 12px
  gutter-x: 10px
  gutter-y: 16px
  card-inner-padding: 16px
---

## Brand & Style

This design system is tailored for a high-end mobile commerce experience, specifically optimized for the WeChat Mini Program ecosystem. It adopts a **Minimalist** and **Corporate Modern** aesthetic, focusing on clarity, efficiency, and a "clean white" canvas that allows product imagery to remain the focal point. 

The brand personality is professional, reliable, and unobtrusive. By utilizing generous whitespace and a restricted color palette, the UI creates a calm browsing environment that reduces cognitive load. The emotional response is one of organized sophistication and trust.

**Key Stylistic Directions:**
- **Clarity over Decoration:** Every element serves a functional purpose.
- **Micro-interactions:** Subtle transitions when switching categories to maintain context.
- **Negative Space:** Large margins and paddings to separate distinct product groups without relying on heavy borders.

## Colors

The palette is rooted in a "Pure & Functional" philosophy. 

- **Primary Blue (#007AFF):** Used exclusively for active states, selected categories, and primary action indicators. It provides a modern, tech-forward accent.
- **Price Red (#E02020):** Reserved strictly for pricing and urgent promotional tags to ensure high visibility against the neutral backdrop.
- **Neutral Scale:** 
    - `#F8F8F8` serves as the global background to provide a soft contrast against white product cards.
    - `#333333` is the primary text color for readability.
    - `#999999` is used for secondary information, metadata, and inactive states.

## Typography

We use **Plus Jakarta Sans** for its modern, approachable feel and excellent legibility at small sizes. The typographic scale is tightly controlled to maintain the minimalist aesthetic.

- **Hierarchy:** We use font weight (Regular vs. Semi-Bold) rather than drastic size changes to indicate importance.
- **Vertical Rhythm:** Line heights are set to 1.4x or 1.5x the font size to ensure a breathable layout.
- **Alignment:** Category sidebars are center-aligned or left-aligned with a 4px active indicator (vertical bar) to the left.

## Layout & Spacing

The layout follows a **Fixed-Fluid Hybrid** model optimized for mobile screens. 

1.  **Sidebar Navigation:** A fixed 88px left column for top-level categories.
2.  **Main Content:** A fluid right column that houses product groups.
3.  **The 4px Grid:** All spacing (margins, paddings, gutters) must be increments of 4px.
4.  **Grouping:** Product cards are grouped within white containers (`#FFFFFF`) against the light grey (`#F8F8F8`) background to create "islands" of information.

**Breakpoints:**
- **Mobile (Default):** 2-column or 3-column product grid within the main content area.
- **Tablet:** Expanded sidebar and 4-column product grid.

## Elevation & Depth

This system avoids heavy drop shadows in favor of **Tonal Elevation** and **Low-Contrast Outlines**.

- **Level 0 (Background):** `#F8F8F8`.
- **Level 1 (Cards/Containers):** `#FFFFFF` with no shadow, or a very subtle `0px 2px 8px rgba(0,0,0,0.04)` to provide just enough separation from the background.
- **Interactivity:** On-press states for cards should involve a subtle scale down (98%) or a slight background tint change rather than a shadow increase.
- **Floating Actions:** The only element allowed a distinct shadow is the "Back to Top" or "Cart" floating button to signify it sits on a separate plane.

## Shapes

The shape language is "Soft Modern," balancing organic curves with structured layouts.

- **Product Cards:** Use a **10px** corner radius to feel substantial yet safe.
- **Capsule Labels:** Secondary category tags or filter chips use a **20px (Pill)** radius, creating a distinct visual difference from the rectangular product cards.
- **Selection Indicators:** The active category bar in the sidebar uses a 2px rounded-right edge.

## Components

### Buttons & Tags
- **Primary Button:** Full blue background, white text, 8px corner radius.
- **Capsule Tag:** Active state uses `#333333` background with white text; Inactive state uses `#FFFFFF` with a thin `#EEEEEE` border.

### Sidebar Category
- Vertical list. Active state: `#333333` text with a 3px thick blue vertical bar on the left edge. Inactive state: `#999999` text.

### Product Card
- **Layout:** Vertical (Image top, Text bottom) for grids; Horizontal (Image left, Text right) for lists.
- **Corner Radius:** 10px.
- **Price:** Bold `#E02020` text, always preceded by a smaller currency symbol.

### Search Bar
- Background: `#FFFFFF`.
- Border: 1px solid `#EEEEEE`.
- Icon: Minimalist linear search icon in `#999999`.

### Input Fields
- Understated design with a 1px bottom border or a subtle light grey background fill. Focus state indicated by a change in border color to Primary Blue.