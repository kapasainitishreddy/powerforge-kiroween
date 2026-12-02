# Design — Creature fusion and battle laboratory

## Category proof
Combine lore research with a deterministic combat engine and interactive visual arena

## Technical approach
Separate data-driven creature definitions from pure combat reducer; test deterministic turns, energy bounds, win/loss, exports and keyboard access.

## User flow
1. Open without credentials.
2. Use a sample scenario to exercise the defining capability.
3. Change an input and observe a meaningful state transition.
4. Recover or undo where supported, then export a tangible result.

## Non-functional requirements
Accessible HTML controls, responsive layout, readable contrast, keyboard functionality, reduced-motion friendliness, deterministic test coverage, validation of user-imported data and no external paid services.

## MVP boundary
No undeclared AI generation, native Flash conversion or camera-based tracking. Shipping functionality is listed in the README.
