# Pauly JR theme

Palette, color schemes, and typography for the Pauly Jr. Pictures production coordination project.

## Reference and direction

Primary website reference: [Hirehouse sign-in](https://hirehouse-crav.vercel.app/login), inspected on 15 December 2026. The values marked **observed** below come from the rendered page's computed styles. They describe this page, not a verified official brand specification.

Existing brand references: [brand assets](assets/brand/README.md). Their yellow, black, and white identity supports the reference site's direction. The orange/peach YouTube banner is a separate treatment; do not use it as the application's primary palette. Preserve the supplied logo artwork rather than recreating its lettering in a font.

Use a restrained production workspace: dark navigation, yellow brand accents, warm neutral canvas, white editing surfaces, and clear text. Call times, scene details, locations, and revision notices should take visual priority over decoration.

## Core palette

| Token | Color | Role | Basis |
| --- | --- | --- | --- |
| `brand` | `#FFD50D` | Brand accent, selected markers, header rule | Observed |
| `header` | `#0B0B0B` | Navigation and brand header | Observed |
| `canvas` | `#F2F1EC` | Main application background | Observed |
| `surface` | `#FFFFFF` | Forms, sheets, dialogs, secondary buttons | Observed |
| `text` | `#1D1D1F` | Headings, body text, primary button fill | Observed |
| `text-muted` | `#6E6E73` | Supporting text on white surfaces | Observed |
| `text-faint` | `#A1A1A6` | Nonessential decoration or disabled treatment | Observed; avoid for readable instructions |
| `border` | `#E8E8ED` | Subtle surface dividers | Observed |
| `border-strong` | `#D2D2D7` | Secondary button outline | Observed |
| `link` | `#806B07` | Underlined text links on light surfaces | Observed |
| `control-border` | `#85858C` | Input boundaries requiring stronger contrast | Recommended extension |
| `brand-soft` | `#FFF7CC` | Selected rows and brand-tinted notices | Recommended extension |
| `brand-hover` | `#E5BE00` | Hover fill for yellow actions | Recommended extension |

Yellow is an accent, not a body-text color on white. Use `#1D1D1F` text on yellow and white text on charcoal. Keep the darker gold `link` distinct from the bright brand yellow.

## Color schemes

### Default light scheme

Use `canvas` around white work surfaces. Navigation uses `header`, white text, and a thin yellow rule. Primary actions use charcoal with white text, matching the reference. Secondary actions use white with charcoal text and an outline. Selected navigation items and active tabs use a yellow marker with a text/shape indicator.

Reserve filled yellow buttons for a deliberately emphasized action; avoid multiple competing yellow actions on one screen. Use a solid dark focus outline on light surfaces and a yellow outline on dark surfaces, with a visible offset.

### Dark scheme — proposed extension

This scheme was not observed on the reference site. Use it only if the project implements a theme option.

| Role | Color |
| --- | --- |
| Canvas | `#111113` |
| Surface | `#1D1D1F` |
| Raised surface | `#29292D` |
| Primary text | `#F5F5F7` |
| Supporting text | `#B5B5BD` |
| Decorative divider | `#3A3A40` |
| Control boundary | `#85858C` |
| Brand, links, focus | `#FFD50D` |
| Primary action | Yellow fill with `#1D1D1F` text |
| Selected surface | `#3B330B` with `#FFF3B0` text |

### Print / PDF scheme

Print the call sheet on white with `#1D1D1F` text. Remove navigation, editing controls, shadows, and page background fills. Use dark rules to separate schedule sections; retain textual status labels. Yellow may accent the logo or section headings, but the sheet must remain understandable in grayscale and with background printing disabled.

## Semantic colors — recommended extensions

These are functional additions for call-sheet states, not colors extracted from the login page. Pairs below are for the light scheme.

| Meaning | Text / icon | Background | Example label |
| --- | --- | --- | --- |
| Success | `#166534` | `#DCFCE7` | Saved / confirmed |
| Warning | `#854D0E` | `#FEF3C7` | Revised / needs review |
| Error | `#B91C1C` | `#FEE2E2` | Save failed / required field |
| Information | `#1E40AF` | `#DBEAFE` | Published snapshot |
| Neutral | `#52525B` | `#F4F4F5` | Draft |

Always pair color with a label or icon. A yellow brand highlight must not imply a warning by itself. For dark mode, use pale semantic text on dark tinted surfaces: success `#BBF7D0` / `#143322`, warning `#FDE68A` / `#3B2C13`, error `#FECACA` / `#3B1818`, information `#BFDBFE` / `#182A47`.

## Typography

### Font family

The reference uses a platform-native sans-serif stack. Preserve it for continuity and fast loading:

```css
--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Display",
  "Segoe UI", Roboto, Helvetica, Arial, "Noto Sans Malayalam",
  "Noto Sans Devanagari", "Nirmala UI", sans-serif;
```

This is a fallback stack, not evidence that SF Pro is served as a webfont. Each device selects an installed matching font. If Malayalam coverage is unavailable on target devices, bundle Noto Sans Malayalam with the application. Verify mixed English/Malayalam names and notes in browser print output as well as on screen.

Use one family throughout the interface. Preserve Malayalam shaping and natural line height; do not apply uppercase transforms or tight tracking to user-entered multilingual content. Use tabular numerals for call times, durations, day numbers, and aligned schedule columns.

### Observed reference treatments

| Element | Size | Weight | Notes |
| --- | --- | --- | --- |
| Hirehouse wordmark text | 18px | 800 | Approximately `-0.02em` tracking |
| Pauly JR header label | 12.5px | 700 | Uppercase, 1.75px tracking; brand treatment only |
| Sign-in heading | 25px | 700 | Compact page heading |
| Supporting copy | 14px | 400 | Approximately 1.55 line height |
| Form label | 13px | 600 | Increase to 14px in the project |
| Input text | 14px | 400 | Increase to 16px for mobile forms |
| Button text | 14px | 600 | Approximately 1.2 line height |
| Small helper copy | 12.5px | 400 | Increase size and contrast for actionable guidance |

### Project type scale

Use the following accessible adaptation rather than copying the reference's smallest text sizes.

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Main page title | 2rem / 32px | 700 | 1.2 |
| Section heading | 1.5625rem / 25px | 700 | 1.25 |
| Subheading | 1.25rem / 20px | 600 | 1.35 |
| Body / form input | 1rem / 16px | 400 | 1.55 |
| Label / button / table text | 0.875rem / 14px | 600 labels; 400 data | 1.45 |
| Secondary metadata | 0.8125rem / 13px | 400 | 1.5 |
| Recipient's call time | 2.5rem / 40px | 700 | 1.15 |

Values assume a 16px root size. Respect browser font preferences. Keep body copy left aligned and under roughly 75 characters per line. Use sentence case for UI labels; reserve the observed uppercase treatment for the brand lockup. Let schedule tables scroll horizontally on small screens instead of shrinking text.

## Component treatment

- **Surfaces:** reference cards use an 18px radius and fine borders; retain this for dialogs and focused forms. Keep schedule tables flatter and compact.
- **Inputs:** reference radius is 12px. Use 16px text, an explicit label, and the stronger control boundary when the outline is needed to identify the field.
- **Buttons:** reference buttons are pill shaped (`100px` radius). Use a minimum 44px target height and visible keyboard focus.
- **Spacing:** use a 4px base with 8, 12, 16, 24, 32, and 48px steps. This is a proposed layout system, not a measurement of the reference.
- **Tables:** use tabular times, clear section labels, and subtle horizontal dividers. Show revision and publication states as text badges.
- **Motion:** keep interaction feedback brief; honor reduced-motion preferences. Avoid decorative movement in daily planning views.

## Starter CSS tokens

```css
:root {
  color-scheme: light;
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Display",
    "Segoe UI", Roboto, Helvetica, Arial, "Noto Sans Malayalam",
    "Noto Sans Devanagari", "Nirmala UI", sans-serif;

  --brand: #ffd50d;
  --brand-soft: #fff7cc;
  --brand-hover: #e5be00;
  --header: #0b0b0b;
  --canvas: #f2f1ec;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --text: #1d1d1f;
  --text-muted: #6e6e73;
  --border: #e8e8ed;
  --border-strong: #d2d2d7;
  --control-border: #85858c;
  --link: #806b07;
  --focus: #1d1d1f;
  --action-bg: #1d1d1f;
  --action-text: #ffffff;
  --selected-bg: #fff7cc;
  --selected-text: #1d1d1f;
  --success-text: #166534;
  --success-bg: #dcfce7;
  --warning-text: #854d0e;
  --warning-bg: #fef3c7;
  --error-text: #b91c1c;
  --error-bg: #fee2e2;
  --info-text: #1e40af;
  --info-bg: #dbeafe;
  --neutral-text: #52525b;
  --neutral-bg: #f4f4f5;
  --radius-input: 12px;
  --radius-panel: 18px;
  --radius-button: 100px;
}

[data-theme="dark"] {
  color-scheme: dark;
  --canvas: #111113;
  --surface: #1d1d1f;
  --surface-raised: #29292d;
  --text: #f5f5f7;
  --text-muted: #b5b5bd;
  --border: #3a3a40;
  --border-strong: #85858c;
  --link: #ffd50d;
  --focus: #ffd50d;
  --action-bg: #ffd50d;
  --action-text: #1d1d1f;
  --selected-bg: #3b330b;
  --selected-text: #fff3b0;
  --success-text: #bbf7d0;
  --success-bg: #143322;
  --warning-text: #fde68a;
  --warning-bg: #3b2c13;
  --error-text: #fecaca;
  --error-bg: #3b1818;
  --info-text: #bfdbfe;
  --info-bg: #182a47;
  --neutral-text: #b5b5bd;
  --neutral-bg: #29292d;
}

body {
  font-family: var(--font-sans);
  background: var(--canvas);
  color: var(--text);
  font-size: 1rem;
  line-height: 1.55;
}

:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 3px;
}

header :focus-visible {
  outline-color: var(--brand);
}

.call-time, .schedule-time {
  font-variant-numeric: tabular-nums;
}
```

## Contrast and usage checks

Target at least 4.5:1 for normal text, 3:1 for large text, and 3:1 for essential control boundaries/focus indicators against adjacent colors. The reference's pale helper text and subtle input borders should be strengthened where they carry essential information. Underline links within body copy. Validate actual component pairings, hover/focus/error states, Malayalam rendering, and grayscale print output during implementation; this document is a theme specification, not a completed interface accessibility audit.
