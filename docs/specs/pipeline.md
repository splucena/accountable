# Spec: Pipeline

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The deals as cards on a board.

## Requirements

- **R32.** The board has six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Cards show the deal's name, organization, value, probability, close date and a Late badge when late.
- **R33.** Dragging a card to another column changes the deal's stage (with R17, R30, R31), so dragging to Won or Lost closes the deal. Dragging within a column changes its place. A card can be dropped at any position and stays there after a refresh. Cards can be moved by mouse or keyboard.
- **R34.** Each open column has an "Add deal" button that opens the deal form with that stage chosen. The new deal goes at the top of the column.
- **R35.** The board's header shows the total value and expected revenue of the open deals (Won and Lost aren't counted). Each column, Won and Lost included, shows its count, total value and expected revenue. The figures update as soon as a card is dropped, before the server replies. If the save fails, the card goes back and a message says so.
- **R36.** Clicking a card opens the deal's page.
- **R37.** Open columns always show every card. Won and Lost count all their deals in their totals but show only their 50 most recently closed cards, with a "Show all" link that shows the rest.

## Board positions

**Board positions.** `position` is a gap-spaced integer (1000, 2000, ...). A dropped card takes a position halfway between its new neighbours. When there's no gap left, the column is renumbered in the same transaction. The move endpoint takes the target stage and the IDs of the cards either side of the drop, so the client never sends raw positions.

## Screen

**Pipeline.** Under the title, a Midnight summary bar shows the open pipeline's total value and deal count, the expected revenue in Sea Green, and a thin bar split by each open stage's share of the value with its percentage. Below it, six columns side by side, at least 196px wide each, scrolling sideways if the window is too narrow. Each column has a solid header in its stage color: New, Qualified and Proposal in their colors with Midnight text, Negotiation in Cerulean Deep with white text, Won in Midnight with Sea Mist text and Lost in Slate with Midnight text. The header shows the stage name, the count, total value and expected revenue, and, on open stages, a "+" button to add a deal at that stage. Cards are white with 14px corners and show the deal's name, organization, the main contact's initials in a Midnight circle, the value in JetBrains Mono, a thin probability bar in the stage color with the percentage, and the close date. Late cards have a Raspberry outline all round and a Raspberry Deep "Late" chip, and the date turns Raspberry Deep. Won and Lost cards are paler and show "Won" or "Lost" with the date, and Lost cards a chip naming the stage they were lost from. A card lifts with a shadow while dragged. Won and Lost end with "Show all".

## API

| Method and path | Purpose |
|---|---|
| `POST /api/deals/{id}/move` | `{ stage, before_id, after_id }`: change stage and place |
| `GET /api/pipeline` | Every column's cards (Won and Lost limited unless `all=true`) and totals |
