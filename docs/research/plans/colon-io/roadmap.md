# Colon.io delivery plan

**Critical path:** original rules → local complete match → private room and durable transitions → reconnect acceptance. Public queues are outside the MVP.

**Estimate basis:** solo dev with TS/web experience, 24 focused hours/week; effort includes QA and some iteration, not calendar dependency acquisition. No product or external resource is assumed already approved.

| Stage / epic | Effort | Depends on / deliverable | Exit gate |
|---|---:|---|---|
| 1. Technical proofs | 20–35 h | Thin reducer + versioned receipt in isolated storage; keyboard/touch SVG interaction; QA clients only. | Duplicate apply, stale rejection, timer ordering and restart readback demonstrated; controls accessible on chosen devices. If not, narrow loop or revise transport. |
| 2. Core prototype | 40–65 h | Accepted rules outline → hot-seat board, seeded tide and contracts, scoring and result. | A seeded match reaches terminal state with the rule-defined result. Prototype cumulative **60–100 h (3–5 wk)**. |
| 3. Vertical slice | 55–90 h | Original small art set; minimal end-to-end invite, seat, synchronized turn, reconnect, finish on staging. | Four browser clients complete a match; crash/retry preserves exactly one durable state effect per accepted ID; keyboard and touch input work. |
| 4. MVP / private rooms | 135–220 h | Match variants within a single board, onboarding, visual/readability pass, eligibility and session UX, operations dashboard/runbook. | All [MVP exits](overview.md#mvp-scope-and-exits), or explicit rework decision before launch. Cumulative **250–410 h (11–18 wk)**. |
| 5. Alpha | +45–80 h | Balance, accessibility/locale pass, diagnostic commands; reset strategy and support workflow. | Rehearse staging restore and rollback. No new features needed for an alpha. |
| 6. Beta | +50–110 h | Secure provisioning, error tracking and capacity validation; restrict scope if reconnect/support costs dominate. | Load target met or revised with data, no known state corruption/session bypass, support response plan. |
| 7. Launch | +25–50 h | Original name/assets cleared; deploy, backups, incident plan and feedback intake. | Launch checklist signed; gradual invite rollout if needed; no monetization unless commercial gate earned. |
| 8. After launch | Re-estimate per outcome | More scenarios, logging/replay or nominated organizers; ranked/public queue only with repeat player volume. | Demonstrate match supply and operating budget before opening queues or adding ads/payments. |

### Dependencies and validation priority

1. Write down turn order, route capacity and tiebreakers before tuning UI. Unit tests pin the rules, integration tests pin persistence, end-to-end tests pin observables.
2. Define guest seat and match lifecycle before reconnect. Keep a server version and separate presence; before adding matchmaking, close reconnect/expiry holes under simulated network loss.
3. Ship one complete board before art variants. Measure time to the first valid move in the vertical slice.
4. If one risk blocks: retain the local loop as the research artifact and do not present a production-ready result. A framework replacement must directly reduce a demonstrated blocker.

**Effort check:** 20–35 + 40–65 + 55–90 + 135–220 = 250–410 hours. Initial modeled cash USD 50–450 and service budget USD 15–70/month for low-volume play; revise with quotes and pilot measurements. No store or signup charge was incurred during research.
