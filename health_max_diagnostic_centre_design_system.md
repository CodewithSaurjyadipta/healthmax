---
name: "Health Max Diagnostic Centre"
description: "A calm, high-contrast clinical design system for an Indian diagnostic centre and pathology laboratory, built for patient trust and multi-generational accessibility."
---

## Overview

Health Max Diagnostic Centre embodies the quiet authority of an established medical institution. Designed for patients and families across India—from young adults booking quick blood panels to older patients scheduling specialist consultations—the interface prioritizes legibility, predictable navigation, and clinical clarity over decorative flair.

The visual language pairs **Minimalism** with **Institutional Precision**: generous whitespace, crisp 1px borders, deep navy authority, muted teal healthcare accents, and warm off-white surfaces.

## Colors

The palette is anchored in Deep Navy (`#102A43`) for institutional trust and headings, paired with Muted Teal (`#0D6969`) for clinical actions and secondary highlights, set against warm off-white and pure white surfaces with dark charcoal body copy (`#1B1C1E`).

```yaml
colors:
  success: "#1B6E4F"
  on-success: "#FFFFFF"
  warning: "#8A5A00"
  on-warning: "#FFFFFF"
  light:
    primary: "#00152A"
    on-primary: "#FFFFFF"
    primary-container: "#102A43"
    on-primary-container: "#D1E4FF"
    secondary: "#0D6969"
    on-secondary: "#FFFFFF"
    secondary-container: "#A3F0EF"
    on-secondary-container: "#003737"
    tertiary: "#201100"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#3B2400"
    on-tertiary-container: "#FFDDB4"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF9FB"
    on-background: "#1B1C1E"
    surface: "#FAF9FB"
    surface-dim: "#DBD9DC"
    surface-bright: "#FAF9FB"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F3F5"
    surface-container: "#EFEDF0"
    surface-container-high: "#E9E8EA"
    surface-container-highest: "#E3E2E4"
    on-surface: "#1B1C1E"
    surface-variant: "#E0E2EA"
    on-surface-variant: "#43474D"
    outline: "#74777E"
    outline-variant: "#C3C6CE"
    inverse-surface: "#2F3032"
    inverse-on-surface: "#F2F0F3"
    inverse-primary: "#B0C9E8"
  dark:
    primary: "#B0C9E8"
    on-primary: "#19324B"
    primary-container: "#102A43"
    on-primary-container: "#D1E4FF"
    secondary: "#87D3D3"
    on-secondary: "#003737"
    secondary-container: "#006262"
    on-secondary-container: "#B1FEFE"
    tertiary: "#E8C08C"
    on-tertiary: "#442B04"
    tertiary-container: "#3B2400"
    on-tertiary-container: "#FFDDB4"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#121315"
    on-background: "#E3E2E4"
    surface: "#121315"
    surface-dim: "#121315"
    surface-bright: "#38393B"
    surface-container-lowest: "#0D0E10"
    surface-container-low: "#1B1C1E"
    surface-container: "#1F2022"
    surface-container-high: "#292A2C"
    surface-container-highest: "#343537"
    on-surface: "#E3E2E4"
    surface-variant: "#43474D"
    on-surface-variant: "#C3C6CE"
    outline: "#8D9198"
    outline-variant: "#43474D"
    inverse-surface: "#E3E2E4"
    inverse-on-surface: "#2F3032"
    inverse-primary: "#49607C"
```

## Typography

**DM Sans** provides clean, approachable geometric clarity for headings and navigation, paired with **Hanken Grotesk** for comfortable, high-legibility body copy and **DM Mono** for reference numbers, test codes, and tabular clinical metrics.

```yaml
typography:
  display-lg:
    fontFamily: "DM Sans"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "DM Sans"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "DM Sans"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "DM Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  title-lg:
    fontFamily: "DM Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Hanken Grotesk"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Hanken Grotesk"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 23px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Hanken Grotesk"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "DM Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "DM Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "DM Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a centred `1280px` max-width container with a 12-column grid and `24px` gutters. Mobile layouts (`390px`) stack cleanly into a single column with `16px` horizontal padding and generous vertical rhythm (`48px`–`64px` between major sections) so older and younger users can scan without crowding.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  section-lg: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface shifts** (`surface` `#FAF9FB` alternating with `surface-container-lowest` `#FFFFFF` and `surface-container-low` `#F4F3F5`) and **crisp 1px `outline-variant` borders** rather than drop shadows or frosted glass. Interactive focus states use clear 2px outlines in `primary` or `secondary`.

## Shapes

Corners are restrained and architectural—never pill-shaped for primary actions or overly rounded on containers.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, purposeful, and never decorative. Interactive controls respond within `120ms`, and panels transition smoothly in `200ms`. Respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, factual, empathetic, and medically responsible.
- **Capitalisation:** Sentence case for headings, buttons, and form labels; Title Case for formal test and package names (e.g., `Complete Blood Count (CBC)`).
- **CTAs:** Verb-first, outcome-clear labels (`Book a Diagnostic Test`, `Find a Doctor`, `View Details`, `Confirm Appointment`).
- **Clinical integrity:** Never make diagnostic claims, treatment recommendations, or invent certifications, statistics, or patient reviews. Mark configurable placeholders (prices, report turnaround times, branch addresses) clearly and realistically.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Select** → `@components/select.html` — `select-native`, `select-custom`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`

## Do's and Don'ts

- **Do:** Use generous whitespace, 1px `outline-variant` borders, tabular numerals (`tabular-nums`) for prices/times/reference IDs, and clear preparation indicators (e.g., fasting required vs. no fasting).
- **Don't:** Use gradient backgrounds, glassmorphism/backdrop-blur, pill-shaped buttons, floating decorative shapes, excessive shadows, repetitive 3-column icon card grids, or fabricated certifications/reviews/stats.
