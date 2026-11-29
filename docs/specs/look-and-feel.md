# Spec: Look and feel

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The look, the shell and the brand.

## Requirements

- **R62. Theme choice.** The user menu (R55) offers the theme as three choices: Light, Dark and System. The choice applies at once to every screen, the sign-in screen included. The default is System.
- **R63. Remembered.** The choice is remembered in the browser it was made in, so it's still there after a refresh, a restart, and signing out and in again. It belongs to that browser, not to the person's account. The theme is applied before the first screen is drawn, so the wrong theme never flashes.
- **R64. System.** System follows the device's light or dark setting, and follows it when the setting changes while the app is open.
- **R65. Dark meets the brand's contrast.** Every screen, dialog, chart, chip and the sign-in screen has a dark version. Text has at least 4.5:1 contrast against the surface it sits on, and large text, icons, dots and chart marks at least 3:1, as in the light theme. Stages, statuses and the late and overdue signals mean the same in both themes.

## Look

The look follows mockup B, "Command": `docs/mockups/b-dashboard.html` and `docs/mockups/b-pipeline.html`, with their screenshots beside them. Mockups A and C stay in `docs/mockups/` for reference. It differs from the mockup in four ways:

- The header has a search box that works across the whole app (R58) and the user menu (R55), as well as the page's main action. Each table keeps its own search box too.
- The funnel's Negotiation band uses Cerulean Deep, because it carries a white label. The mockup used the bright Cerulean there.
- The mockup's figures are sample values; the app shows the real data.
- The mockups are in the light theme only. The dark theme follows the Brand section.

## Shell

**Shell.** A fixed icon rail, 96px wide, on Midnight. The Accountable mark sits at the top in a Sea Green rounded square, then links to Dashboard, Pipeline, Deals, Contacts and Organizations, each a Lucide icon with a short label under it in Sea Mist. The current page's link has a faint Sea Green background, a Sea Green icon and a white label. The main area has the page background and a top bar: the page title in Instrument Sans at 28px semibold on the left, then the search box (see `search.md`), then the page's main action (such as "Add deal" in Sea Green), then the user menu's button, a 40px circle with the person's initials (see `accounts.md`). The content sits in panels, white in the light theme and black in the dark, with 18px rounded corners.

## Record pages

**Record pages.** A header panel with the name, key details and Edit and Delete buttons. Under the key details, a muted line says who added the record and when and, once it has been changed, who last changed it and when (R56). Below it, two columns: on the left the linked records (an organization's contacts and deals; a contact's organization and deals; a deal's organization and contact); on the right the timeline, with "Log activity" at its top. Each timeline entry has an icon for its type, the description, the date and time with who added it (R56), any linked record, and a follow-up chip. System entries are shown smaller and in a muted color so notes, calls and emails stand out.

## Brand

The look follows Accountable's brand skill, which takes priority over general design guidance.

**Fonts.** Instrument Sans, Instrument Serif and JetBrains Mono are bundled through the `@fontsource` packages and imported in the app's entry file, so nothing is fetched from Google Fonts and the app looks the same however slow the connection is. Instrument Sans for headings and body (16px body, 14px in tables). Instrument Serif for the dashboard greeting only. JetBrains Mono for money, numbers, dates and IDs.

**Colors.** These are the light theme's colors; the Dark theme section below says what changes. Six stages, six colors: New is Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight and Lost Slate. Slate is for closed and inactive things. Raspberry is kept for things that need attention: late deals, overdue follow-ups and deleting.

| Role | Color | Text on it |
|---|---|---|
| Primary (main actions, current nav item, New stage) | Sea Green `#06D6A0` | Midnight |
| Secondary (Qualified stage, lead status) | Marigold `#FFC145` | Midnight |
| Tertiary (Proposal stage) | Coral `#F78C6B` | Midnight |
| Information (Negotiation stage, qualified status) in charts, dots and icons | Cerulean `#118AB2` | No small text |
| Information chips, badges and buttons; links | Cerulean Deep `#0B6A8A` | White |
| Alert (late, overdue) in charts, dots, icons and highlights | Raspberry `#EF476F` | No small text |
| Alert chips, badges and buttons (Late, Overdue, Delete) | Raspberry Deep `#C42350` | White |
| Won stage, customer status, sidebar | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Lost stage, closed and inactive things | Slate `#9FB0B5` | Midnight |
| Ink on light backgrounds | Midnight `#073B4C` | |
| Page background | `#F0F4F5` | |
| Panels and cards | White | |

White on Cerulean (about 4.0:1) and white on Raspberry (about 3.6:1) only pass for large text, so anything small with white text on it uses the deep shade as its fill: Cerulean Deep (6.1:1) and Raspberry Deep (5.7:1). The bright Cerulean and Raspberry are used where there's no small text on them: chart series, stage dots, icons, card highlights and large figures.

For small text in a brand color on white, use the darkened shades: Sea Green `#037A5C`, Marigold `#8A5A00`, Coral `#B4532F`, Cerulean Deep `#0B6A8A`, Raspberry Deep `#C42350`. Each meets 4.5:1 on white. Slate is too light for text on white, so text in a Slate context is Midnight. Charts use Sea Green, Marigold and Coral first, then Cerulean, Raspberry and Slate, as the brand sets out. The stage colors are fixed so a stage looks the same on every screen.

**Surfaces.** Panels have rounded corners (18px, 14px for cards), no outline and at most a very soft shadow. No border on one edge of a panel, no line across the top of the page, and no gradient fills except, at most, a faint fill under the revenue line.

**Tone.** Plain business English, short labels ("Add deal", "Log activity", "Mark done"), no jargon and no exclamation marks. Money always shows the currency: `$12,500`, and large figures on the dashboard may shorten to `$1.2M`. Messages say what happened and what to do: "Enter an email address like name@company.com."

### Dark theme

The dark theme follows the brand skill: the page is `#04232E`, panels and cards are black, and ink is Sea Mist `#CDD8DB`. The brand colors keep their roles. Where a color's light-theme shade wouldn't read on dark, the table says what is used instead; contrast is measured against black panels and against the `#04232E` page.

| What | Light theme | Dark theme |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and cards | White | Black `#000000` |
| Ink (body text, headings) | Midnight `#073B4C` | Sea Mist `#CDD8DB` (14.4:1 on black, 11.2:1 on the page) |
| Won stage, customer status | Midnight, with Sea Mist text | Sea Mist, with Midnight text (8.3:1). Midnight is too close to black to read as a color there. |
| Small text in Sea Green, Marigold or Coral | The darkened shades | The bright shades (at least 8.9:1 on black, 6.9:1 on the page) |
| Small text in Cerulean, and links | Cerulean Deep `#0B6A8A` | `#4FB3D9` (8.8:1 on black, 6.8:1 on the page) |
| Small text in Raspberry | Raspberry Deep `#C42350` | `#FF7A99` (8.5:1 on black, 6.6:1 on the page) |
| Chips, badges and buttons with white text | Cerulean Deep, Raspberry Deep | The same |
| Chart series, dots, icons, highlights, the late card's outline | Bright Cerulean and Raspberry | The same (Cerulean 5.3:1 and Raspberry 5.8:1 on black, over 3:1 on every dark surface) |
| Slate (closed, inactive) | Slate with Midnight text | The same |
| Tints behind alerts, such as pale Raspberry for an overdue follow-up and pale Marigold for one due today | Pale tint | The brand color at 20% over black, with Sea Mist text |
| Midnight surfaces: the rail, the dashboard's top panel, summary bars | Midnight, with Sea Mist text | The same |
| Chart grid lines and axes | Faint Slate | Sea Mist at low strength |

`#4FB3D9` and `#FF7A99` aren't in the brand skill. They are Cerulean and Raspberry lightened for text on dark, as the skill directs for brand colors on dark backgrounds. Sea Green and Marigold are already light, so they are used as they are. In the funnel, the Won band is Sea Mist with a Midnight label in the dark theme. The mockups show the light theme only.
