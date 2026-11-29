# Spec: Look and feel

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The look, the shell and the brand.

## Look

The look follows mockup B, "Command": `docs/mockups/b-dashboard.html` and `docs/mockups/b-pipeline.html`, with their screenshots beside them. Mockups A and C stay in `docs/mockups/` for reference. It differs from the mockup in three ways:

- There are no search boxes in the header. Search is in each table, not across the whole app or the board, so the header keeps only the page's main action.
- The funnel's Negotiation band uses Cerulean Deep, because it carries a white label. The mockup used the bright Cerulean there.
- The mockup's figures are sample values; the app shows the real data.

## Shell

**Shell.** A fixed icon rail, 96px wide, on Midnight. The Accountable mark sits at the top in a Sea Green rounded square, then links to Dashboard, Pipeline, Deals, Contacts and Organizations, each a Lucide icon with a short label under it in Sea Mist. The current page's link has a faint Sea Green background, a Sea Green icon and a white label. The main area has the page background, a page title in Instrument Sans at 28px semibold on the left, the page's main action (such as "Add deal" in Sea Green) on the right, and content in white panels with 18px rounded corners.

## Record pages

**Record pages.** A header panel with the name, key details and Edit and Delete buttons. Below it, two columns: on the left the linked records (an organization's contacts and deals; a contact's organization and deals; a deal's organization and contact); on the right the timeline, with "Log activity" at its top. Each timeline entry has an icon for its type, the description, the date and time, any linked record, and a follow-up chip. System entries are shown smaller and in a muted color so notes, calls and emails stand out.

## Brand

The look follows Accountable's brand skill, which takes priority over general design guidance.

**Fonts.** Instrument Sans, Instrument Serif and JetBrains Mono are bundled through the `@fontsource` packages and imported in the app's entry file, so nothing is fetched from Google Fonts and the app looks the same with no internet connection. Instrument Sans for headings and body (16px body, 14px in tables). Instrument Serif for the dashboard greeting only. JetBrains Mono for money, numbers, dates and IDs.

**Colors.** Six stages, six colors: New is Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight and Lost Slate. Slate is for closed and inactive things. Raspberry is kept for things that need attention: late deals, overdue follow-ups and deleting.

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
