# Colon.io — Paper rulebook v0.1

**Three players. The player with the most completed contracts wins.** Use the crossings to deliver to the Market, but plan for the tide to close a route or for a rival to deny access.

> **Playtest hypotheses:** The operational rules and all numbers below are provisional, including the starting values carried over from the [design brief](game-design.md). The worked match demonstrates the rules on paper; it is not a playtest or evidence of balance.

## 1. Map and setup

Copy the map onto a sheet. Use a six-sided die, a pencil, and scraps of paper for hidden contest choices. No pieces need to move on the map.

```text
Base A ----\
Base B ----- Junction ----+---- Stone Ford -----+---- Market
Base C ----/              |---- Harbor Ferry ---|
                          \---- Ridge Road -----/
```

Each base has free access to the shared Junction. From there, each route leads independently to the Market. Stone Ford and Harbor Ferry are the contested crossings; Ridge Road is the slower route no one controls.

| Route | Low tide | Middle tide | High tide | Starting controller |
| --- | --- | --- | --- | --- |
| Stone Ford | Open | Open | Closed | A |
| Harbor Ferry | Closed | Open | Open | B |
| Ridge Road | Open | Open | Open | None |

1. Draw folded slips labeled A, B, and C to assign seats at random. Turn order is **C → A → B** in every round.
2. Each player starts at their base with **3 strength, 3 coins, 0 completed contracts, and no Ridge Road delivery in progress**. Track these four values publicly. Strength and coins are counts on paper; use hidden scraps only to commit strength in a contest.
3. Mark the starting controllers on the map. Set the tide to **Middle** and start round 1. Play **4 rounds**, with one turn per player per round.

## 2. Turn and tide

**First, reveal the tide.** The first turn starts at Middle without a roll. Before every subsequent turn, including the start of a new round, the incoming player rolls once and updates the shared tide before making any choices.

| Roll | Move the tide |
| --- | --- |
| 1–2 | Fall one step |
| 3–4 | Stay where it is |
| 5–6 | Rise one step |

The steps are **Low → Middle → High**. Falling at Low or rising at High leaves it there. The tide lasts until the next turn's roll. Closing a crossing never changes its controller.

**Then, take exactly one main action:** Deliver, Contest, or Recruit. Asking for passage costs no action. Resolve the chosen action before the next player rolls. After B acts, advance the round unless it was round 4.

## 3. Deliver a contract

Each player starts with one contract: take a load from their base to the Market. Delivering it earns **1 completed contract** and makes a new contract available for a later turn. There is no movement to track between actions; a Ridge Road mark tracks the load, not the player.

| Route | What one Deliver action does |
| --- | --- |
| Open crossing you control | Complete the contract immediately, free of charge. |
| Open crossing a rival controls | Complete the contract immediately if granted free passage or if you pay the quoted toll. |
| Ridge Road, no load in progress | Mark a load in progress. Do not score yet. |
| Ridge Road, load in progress | Clear your mark and complete the contract, regardless of tide or control. |

If you have a Ridge Road load in progress, your next **Deliver** action must finish it. You may Contest or Recruit instead and leave the mark in place. You cannot finish a load on the turn you start it, and an unfinished load earns nothing when the match ends.

**Passage and tolls.** Before choosing your action, you may ask the controller of each open rival crossing once. You may propose a price; the controller gives one final answer for that crossing this turn: free, **1 coin**, **2 coins**, or refuse. A refusal, a closed crossing, or a price you cannot afford makes that crossing unavailable for delivery this turn. You can still choose any other legal route or action. If you choose to deliver through a priced crossing, pay the controller immediately and score the contract; otherwise, no payment is made. No other coin transfers or income are allowed.

## 4. Contest a crossing

You may contest **one open crossing controlled by a rival** if you have at least 1 strength. Reach it from the Junction without paying a toll or asking for passage. You cannot contest a closed crossing.

1. As attacker, name the crossing. Its controller is the defender. Both write down a whole number privately: the attacker must commit **at least 1** and the defender may commit **0**. Neither may commit more than their current strength.
2. Reveal together. Both immediately subtract the strength they committed, regardless of the outcome.
3. If the attacker committed more, mark the attacker as the new controller. Otherwise, including on a tie, the defender keeps control.

This uses only the attacker's action. Defending does not use the defender's next turn. Control changes immediately, but capturing never scores a contract, grants coins or strength, or lets the attacker deliver on the same turn.

## 5. Recruit

Add **2 strength** to your total at your base. There is no coin cost or strength cap. You may recruit even with zero strength, no crossing, or no open passage. No one is eliminated.

## 6. End the match and name the winner

Stop immediately after B's turn in round 4, even if no one has scored. Of the players with the most completed contracts, the one with the most coins wins. If still tied, the tied player earliest in **C → A → B** wins. Ownership, remaining strength, and unfinished loads do not count.

## 7. Worked match

Start at Middle with A controlling Stone Ford and B controlling Harbor Ferry. Below, a roll is written as `5 → High`. Routine deliveries are grouped.

1. **Round 1.** C pays A 1 coin to deliver through Stone Ford. A (`5 → High`) cannot use the Ford and chooses to start Ridge Road rather than pay B's 2-coin quote. B (`1 → Middle`) delivers through their own Ferry.
2. **Round 2.** C plans to pay A again, but `5 → High` closes the Ford. B refuses Ferry passage to stop C from taking the delivery lead. Rather than start the detour, C contests the Ferry: C commits 3 and B commits 2. C takes control with **0 strength**; B has **1** left. A (`2 → Middle`) finishes the Ridge Road delivery. B (`1 → Low`) cannot contest the closed Ferry; A refuses Ford passage, so B recruits to **3 strength**.
3. **Round 3.** C (`5 → Middle`) and A (`3 → Middle`) each deliver through their own crossing. B (`5 → High`) cannot use the Ford, and C refuses Ferry passage. B contests the Ferry, spending 1 against C's 0, retakes control, and does not score this turn.
4. **Round 4.** C (`2 → Middle`) has 0 strength and both controllers refuse passage. There is no time to finish a new detour, so C recruits to **2 strength**. A (`3 → Middle`) and B (`5 → High`) repeat the deliveries through their own crossings. Stop after B's turn.

| Player | Completed contracts | Coins |
| --- | ---: | ---: |
| A | 3 | 4 |
| B | 2 | 3 |
| C | 2 | 2 |

**A wins with 3 completed contracts.** The tide removed C's planned route; B's refusal made the other crossing unavailable for delivery. C fought for access rather than starting the slower delivery, but could not defend the crossing after spending all their strength.
