# NextStep Design System

A warm editorial workspace meets a modern founder operating system.
Minimal, calm, precise — designed for founders thinking clearly.

## Principles

- The AI proposes. The founder decides. Visual language reinforces human-in-the-loop: proposals are labeled, never disguised as facts.
- Warm and monochromatic. Ink does the work; color is reserved for tiny decorative accents and semantic text labels.
- Editorial typography over dashboard chrome. Light weights, tight display tracking, generous whitespace.
- Hairlines over shadows. Structure comes from spacing and 1px stone separators, not elevation.

## Color tokens

Defined as CSS custom properties in `frontend/src/index.css` and mirrored in `frontend/tailwind.config.js`.

| Token | Value | Usage |
| --- | --- | --- |
| `eggshell` | `#fdfcfc` | Main application background, input surfaces |
| `taupe` | `#f5f3f1` | Feature cards, secondary sections, sidebar wash |
| `stone` | `#ebe8e4` | Hairline separators, icon/tag backgrounds |
| `ink` | `#000000` | Primary text, primary actions, active nav |
| `graphite` | `#44403b` | Secondary text, headings at rest |
| `smoke` | `#777169` | Body secondary, descriptions |
| `ash` | `#a59f97` | Metadata, placeholders, mono labels |
| `violet` | `#0447ff` | Decorative illustration only — never UI |
| `ember` | `#ff4704` | Decorative illustration only — never UI |

Rules:

- Violet and ember are reserved for small decorative product illustrations. They are never used for buttons, links, interactive states, or status badges.
- Semantic status (task status, plan status, workflow status) is communicated by text labels with restrained neutral styling — never color alone.
- No additional accent colors.

## Typography

- **Inter** — body, navigation, buttons, forms, cards. Weight 300 substitutes for display faces.
- **Geist Mono** — technical metadata, workflow keys, versions; used sparingly.

| Role | Spec |
| --- | --- |
| Display | 48px / weight 300 / line-height 1.08 / letter-spacing −0.02em |
| Heading | 32–36px / weight 300 / tight tracking |
| Subheading | 18px / Inter 400 |
| Body | 16px / Inter 400 / line-height 1.5 |
| Small | 14px / Inter 400 |
| Metadata | 10–13px / muted (`ash`, `smoke`) / mono where technical |

Avoid bold oversized headings. Hierarchy comes from size, weight 300, and whitespace.

## Spacing & layout

- 4px base; preferred steps: 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Max content width ~1280px (`max-w-content`), centered with consistent gutters.
- Cards: 20px radius (`rounded-card`), 24px for large features (`rounded-card-lg`), ~24–32px padding, taupe surface, no shadows.
- Inputs: 8px radius (`rounded-input`), subtle stone border, ink focus ring.
- Buttons: fully pill-shaped. Primary = ink bg / eggshell text. Secondary = eggshell bg / ink text / stone border. Tertiary = ghost.
- Hairline (`border-stone`) separators instead of heavy borders and shadows.

## Application shell

- Fixed left sidebar (desktop): NextStep wordmark, workspace selector, grouped navigation, demo-workspace indicator, pending-review count, "The AI proposes. You decide." footer.
- Nav groups: **Workspace** (Command Center, Tasks & Goals, AI Assistants, Knowledge Base, Workflows) and **Insights** (Progress & Time Saved), plus Founder Setup in the footer.
- Mobile: top bar with wordmark + hamburger; nav becomes a left drawer.
- Active nav item: ink pill. Pending approvals: neutral count chip.

## Components

Centralized in `frontend/src/components/ui.tsx`: `Button` (primary/secondary/tertiary/danger), `IconButton`, `Card`, `SectionTitle`, `PageHeader`, `Meta`, `Tag`, `Field`, `EmptyState`, `ProgressBar`, `Alert`.

Status badges in `frontend/src/components/StatusBadge.tsx` use monochrome neutral styles with text labels and small dots — status is never color-only.

## Accessibility & motion

- Visible `:focus-visible` ink outline; labeled form fields; `aria-current` on active nav; `role="progressbar"` on bars.
- `prefers-reduced-motion` collapses all transitions.
- Responsive: sidebar → drawer on mobile; grids collapse to single column; tables are avoided in favor of stacked rows.
