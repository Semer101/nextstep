# NextStep Design System

A warm editorial workspace for founders who need to make a clear next decision.
Quiet structure, practical language, and a soft olive signal for actions and review states.

## Principles

- The AI proposes. The founder decides. Visual language reinforces human-in-the-loop: proposals are labeled, never disguised as facts.
- Warm and restrained. Ink carries content; olive identifies the primary action, current location, and review states.
- Editorial typography over dashboard chrome. Light weights, tight display tracking, generous whitespace.
- Hairlines over shadows. Structure comes from spacing and 1px stone separators, not elevation.

## Color tokens

Defined as CSS custom properties in `frontend/src/index.css` and mirrored in `frontend/tailwind.config.js`.

| Token | Value | Usage |
| --- | --- | --- |
| `eggshell` | `#fdfcfc` | Main application background, input surfaces |
| `taupe` | `#f5f3f1` | Feature cards, secondary sections, sidebar wash |
| `stone` | `#ebe8e4` | Hairline separators, icon/tag backgrounds |
| `ink` | `#000000` | Primary text and strong contrast |
| `graphite` | `#44403b` | Secondary text, headings at rest |
| `smoke` | `#777169` | Body secondary, descriptions |
| `ash` | `#a59f97` | Metadata, placeholders, mono labels |
| `olive` | `#5b7045` | Primary actions, active navigation, focus |
| `olive-soft` | `#e5ecd9` | Selected and proposed states, subtle highlights |
| `olive-deep` | `#35452a` | Text and icons on olive-soft surfaces |

Rules:

- Olive supports labels and icons with text; color never carries status alone.
- Keep the light olive for selected surfaces and use the darker olive for text or primary actions to preserve contrast.
- Error feedback uses a separate readable error treatment.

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
- Inputs: 8px radius (`rounded-input`), subtle stone border, olive focus ring.
- Buttons: fully pill-shaped. Primary = olive bg / white text. Secondary = eggshell bg / ink text / stone border. Tertiary = ghost.
- Hairline (`border-stone`) separators instead of heavy borders and shadows.

## Application shell

- Fixed left sidebar (desktop): NextStep wordmark, workspace selector, grouped navigation, demo-workspace indicator, pending-review count, "The AI proposes. You decide." footer.
- Nav groups: **Workspace** (Command Center, Tasks & Goals, AI Assistants, Knowledge Base, Workflows) and **Insights** (Progress & Time Saved), plus Founder Setup in the footer.
- Mobile: top bar with wordmark + hamburger; nav becomes a left drawer.
- Active nav item: olive pill. Pending approvals: neutral count chip.

## Components

Centralized in `frontend/src/components/ui.tsx`: `Button` (primary/secondary/tertiary/danger), `IconButton`, `Card`, `SectionTitle`, `PageHeader`, `Meta`, `Tag`, `Field`, `EmptyState`, `ProgressBar`, `Alert`.

Status badges in `frontend/src/components/StatusBadge.tsx` use monochrome neutral styles with text labels and small dots — status is never color-only.

## Accessibility & motion

- Visible `:focus-visible` olive outline; labeled form fields; `aria-current` on active nav; `role="progressbar"` on bars.
- Press, loading, and page-entry feedback uses short transitions; reduced-motion preferences remove spatial motion.
- Responsive: sidebar → drawer on mobile; grids collapse to single column; tables are avoided in favor of stacked rows.
