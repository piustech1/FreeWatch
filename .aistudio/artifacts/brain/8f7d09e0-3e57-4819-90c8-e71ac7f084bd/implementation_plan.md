# FreeWatch & Ballive Native Store Listing Redesign

Redesign the Apple-themed store interface so both **FreeWatch** and **Ballive** share a faithful App Store layout with a full-bleed edge-to-edge hero header, clean placeholder visual graphics, bidirectional **Suggested** cross-discovery, dual Phone and Android TV APK downloads, and live GitHub Releases synchronization.

## User Review & Critical Decisions

> [!IMPORTANT] All key layout and visual choices below were confirmed during clarification and align directly with your Ballive and FreeWatch reference mockups.

- **Confirmed Decision 1 — Full-Bleed Edge-to-Edge Hero Header**: Replace the padded, rounded screenshot banner (and its video overlay) at the top of the page with a flush, edge-to-edge hero banner sitting behind the floating circular back button, theme toggle, and share action.
- **Confirmed Decision 2 — Clean Placeholder Graphics**: Render clean bespoke SVG and CSS gradient placeholder artwork for the **Ballive** app icon and for both **FreeWatch** and **Ballive** hero banners until final custom image assets are added, while keeping FreeWatch's authentic squircle app icon.
- **Confirmed Decision 3 — Download Buttons & Lower Sections**: Retain the dual **Download for Phone** and **Download for TV** action buttons, the **Suggested** cross-discovery card (`FreeWatch ↔ Ballive`), **What's New** release notes, **Preview** feature cards, and **Information** metadata.

## 1. Overview & Core Concept

- **What It Does**: Serves as a unified, zero-friction storefront for discovering and installing both **FreeWatch** (Luganda-dubbed movies and series) and **Ballive** (live football and 24/7 sports streaming) across Android Phones and Android TV.
- **Target Audience**: Mobile and Android TV users visiting the store web link to install or update official releases without switching external pages.
- **Key Value**: Eliminates unrequested top navigation clutter, fixes visual cropping in the hero header, and establishes a seamless cross-discovery loop via the **Suggested** section.

## 2. User Experience & Visual Design

### Key User Flows
1. **Landing on FreeWatch**: Users immediately see the full-bleed **FREEWATCH** hero banner with floating translucent navigation controls, followed by the squircle `FW` icon, title, subtitle, version/size metadata, **Download for Phone** & **Download for TV** buttons, trust-signal stats (`4.9` rating, `12+` age, `#1` chart), and the **Suggested** card featuring **Ballive**.
2. **Cross-Discovery (`FreeWatch ↔ Ballive`)**: Tapping the **Ballive** card or its **Get** pill switches the view smoothly to **Ballive** with its stadium-blue full-bleed hero banner, `BL` placeholder icon, Phone & TV download buttons, stats (`4.8` rating, `12+` age, `#1 Sports`), and **FreeWatch** appearing under **Suggested**. Tapping the floating `<` back button returns to **FreeWatch**.
3. **Live Release Verification & Downloads**: Tapping **Download for Phone** or **Download for TV** shows progress feedback and triggers the direct `.apk` download fetched from each app's latest GitHub Release. Tapping **Version History** opens the bottom sheet populated with that app's recent GitHub releases.

### Visual Identity & Theme
- **Aesthetic Direction**: Clean iOS App Store editorial aesthetic with crisp whitespace, hairline dividers (`1px`), single-level card elevation, and high daylight contrast.
- **Color Palette & Mood**: Crisp white (`#FFFFFF`) and soft off-white (`#F2F2F7`) canvas in Light Mode paired with true black (`#000000`) and deep charcoal (`#1C1C1E`) in Dark Mode, anchored by Apple Blue (`#0071E3`) for primary actions and deep stadium navy/emerald gradients for Ballive's placeholder visuals.
- **Typography & Hierarchy**: Clean neo-grotesque display headings (`24px` bold app title, `18px` bold section headers) paired with legible `12px–14px` body copy, tabular numerals (`tabular-nums`) for ratings/versions/sizes, and clean unboxed text metadata instead of noisy pill clusters.
- **Component Styling & Layout**: Edge-to-edge hero header (`aspect-[16/9]` / `h-52`) with a dark legibility scrim and floating `44×44px` circular translucent controls (`backdrop-blur-md`), `44px+` touch targets throughout, and responsive expansion from mobile (`375px–430px`) to desktop viewports so the store never looks trapped in an isolated narrow strip on wide screens.
- **Interactive Feedback & Motion**: Smooth `≤200ms` button press scale (`active:scale-95`), smooth scroll-to-top transition when switching between FreeWatch and Ballive, interactive screenshot lightbox modal, and a slide-up Version History sheet.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Bespoke SVG/CSS Placeholder Artwork vs. Cropped Screenshots**
  - *Chosen Approach*: Render tailored vector/gradient SVG scenes for Ballive's icon, Ballive's hero banner, and FreeWatch's hero banner, plus clean feature cards in Ballive's Preview carousel instead of reusing FreeWatch's portrait movie screenshot or video.
  - *Why*: Eliminates cropped portrait UI artifacts and broken/mismatched visuals while keeping the store visually faithful to your reference mockups until final graphic assets are supplied.
  - *Alternatives Considered*: Generating raster images now or leaving FreeWatch screenshots inside Ballive's hero and preview areas.
- **Decision 2 — Single Suggested Cross-Discovery Card**
  - *Chosen Approach*: Keep a single high-intent **Suggested** card directly below the trust stats strip that dynamically points to the sister app (`Ballive` when viewing `FreeWatch`, and `FreeWatch` when viewing `Ballive`).
  - *Why*: Preserves focus on the two official ecosystem apps without introducing unrequested top tabs or multi-app clutter.
  - *Alternatives Considered*: Top segmented tabs or multi-row app lists.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Flow
```
┌──────────────────────────────────────────────────────────────────────┐
│                     Store Application State                          │
│  selectedAppId ('freewatch' | 'ballive') · theme ('light' | 'dark')  │
│  releaseInfo (FreeWatch) · balliveReleaseInfo (Ballive)              │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────┐       ┌──────────────────────────────┐
│   GitHub Releases & RTDB      │       │     Store Page View          │
│ • piustech1/FreeWatch         │       │ • Full-Bleed Hero Header     │
│ • FreeWatch Firebase RTDB     │──────▶│ • App Header & Phone/TV CTAs │
│ • piustech1/ballive           │       │ • 3-Col Stats & Suggested    │
└───────────────────────────────┘       │ • What's New & Preview Rail  │
                                        │ • Info Table & Modals        │
                                        └──────────────────────────────┘
```

### Data Model & State
- **App Registry**: Holds unified metadata (`id`, `name`, `subtitle`, `provider`, `copyright`, `rating`, `ratingsCount`, `age`, `chartRank`, `chartCategory`, `version`, `size`, `releaseDate`, `apkUrl`, `tvApkUrl`, `notes`, `previewCards`) for `freewatch` and `ballive`.
- **Dynamic Sync**: On mount, concurrent REST requests fetch the latest release and release history from GitHub Releases for both repositories (`piustech1/FreeWatch` and `piustech1/ballive`) and from FreeWatch's Firebase RTDB endpoint, safely falling back to defaults if offline or rate-limited.

### Interactive Component & State Mapping
- **Floating Back Button (`<`)**: Returns from `ballive` to `freewatch` cleanly; otherwise triggers browser back history.
- **Phone & TV Download Buttons**: Trigger a visual download progress indicator and initiate the APK download for the currently selected app and target device (`Phone` vs. `TV`).
- **Suggested Card / Get Pill**: Resets active download and expanded-notes state, switches `selectedAppId` to the sister app, and scrolls smoothly to the top of the hero header.
- **Version History & Screenshot Lightbox**: Dynamically bind to whichever app is currently active (`FreeWatch` or `Ballive`).
