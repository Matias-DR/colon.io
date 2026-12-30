# Amber Coast: Conquest rules

Conquest extends the Classic game; Classic remains unchanged. Buildings, roads,
knights, trading, dice and the normal victory target still work as before.
Troops are public and are separate from development knights.

## Troops and orders

- Each setup settlement starts with 2 troops. New buildings start empty.
- Before rolling, place up to `min(3, 1 + floor(controlled tiles / 3))` free
  troops at your buildings. Select a highlighted base and use the carousel to
  place one or more troops in one action, up to its remaining capacity.
  Rolling automatically places any
  remaining troops at the first available buildings in vertex order. Unplaceable
  reinforcements expire.
- During the main phase, spend one wheat and one sheep for 2 troops at a
  building, or two wheat and one ore for 4 at a city. These purchases do not
  spend orders. Settlements hold 6 troops; cities and tiles hold 10.
- Each turn permits two movement orders, at most one of which can be an
  attack or siege. Move between a building and a touching tile, between tiles
  sharing an edge, or between owned buildings connected by up to three owned
  roads. An enemy building blocks a road route. Leave one troop on an occupied
  tile. Empty tiles can be occupied without a battle.

## Battles and sieges

An attack against an enemy tile commits the chosen troops. Roll up to three
attacker dice and two defender dice per round; sort descending, compare pairs,
and remove one troop per comparison. Ties favor the defender. Repeat until
one side has no troops. Survivors hold the tile. The exact win probability is
computed recursively from the dice distributions, not estimated by sampling.

A siege targets an enemy building adjacent to your occupied tile. The enemy
must have another building. A settlement adds 2 temporary defense strength
and a city adds 4. Fortification losses are applied before actual garrison
losses. A successful siege leaves the building standing, returns surviving
attackers to their source, and reserves them there until the attacker's next
turn. The besieged settlement produces nothing and the city produces one
instead of two. A siege ends if its source is lost or can no longer support
the reserved troops. A failed siege leaves surviving defenders in place.

## Production and scoring

An occupied numbered tile gives its controller one extra resource when it
produces, subject to the normal bank shortage and pirate rules. The largest
territorial presence earns 2 Dominion points at five or more tiles; a tied
incumbent retains the award. The award is separate from Longest Road and
Largest Army.

Military orders are validated before spending resources or troops. Checkpoints
validate troop capacities, reservations and battle records. Deterministic
engine tests cover combat, production, recruitment, movement and siege expiry;
competitive simulations measure balance separately from rule correctness.
