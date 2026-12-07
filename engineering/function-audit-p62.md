# Function audit P62: Help, Boat House and camera request

Exact main `a1efa7233eefea2d32b0b9c3d4d2091a0722f0f2`, unchanged app tree `013f44646219ec77e48c571316060fea56bb007e`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. The original evidence is static. No application changes were made.

## 00451370: contextual Help takes priority over Game Menu on Escape

The original Escape branch at `004ab6b3` queries panel 2. A positive result routes to `0045db60` rather than opening the Game Menu at `00458060`. The context resolver at `0045dbc4` and panel-open call at `0045dbcb` identify panel 2 independently of the flag getter.

In the exact port, the shipped Home keyboard listener opens the Game Menu in a neutral context or handles targeting cancellation first. The contextual Help input owner exists but no app code calls its factory. The Query artwork in the ordinary HUD belongs to the Menu button. The 25 extracted actual-menu tests pass, including the neutral Escape control; 18 isolated Help-owner tests pass but do not reach the shipped route. Missing applies to the contextual Help preemption only, not the general flag getter, all Escape cases, or browser-mounted input.

## 004e5ca0: Red Boat House request in Mission 19

Original AI table entry 4 makes type-16 requests for an existing suitable transport workshop when enabled. Red Mission 19 sets state bit 16 via `1044/1022`, selects a positive boat quota and zero balloon quota, and supplies a completed model-13 Boat House. The native producer includes free task slots, minimum free people, availability, count, quota, random choice and same-target checks before writing a request.

In an ordinary exact port run, Red retains the enable bit and quota [8, 0]. Boat House 149 is completed and empty. All 15 port-side producer windows at T62–958 have empty queues, and no type-16 task or Red vehicle appears through T1000. Exact source offers construction and training on this route, but no dispatch for the opted-in request. The windows are not known to be native-eligible turns: native stock and quota counters were not sampled. This is not a claim about dock siting, exact scheduling, physical production, other models, boarding or attack.

## 00419a60: unmodified Backslash requests camera transition mode 3

The original stock table at `005d61e4` binds plain Backslash press to action `0x60`. With modal mask `0x89c661 & 2` clear, `004abe19` applies `00419a60(3,0,0)` and the adjacent call applies `00419a20(0)`. The first leaf writes mode 3 and resets transition fields. The actual original consumer at `00419dfe` branches on mode 3 and schedules periodic work.

On the exact port's actual CPU key handler, plain Backslash does not capture a key, issue a zoom or prevent default. An ordinary equals key calls zoom in the same scene; modal input masks it in the negative control. Exact app search found no separate Backslash route. Missing applies to the distinct configured mode-3 request only, not key replacement, all camera transitions, camera recovery location or the native trajectory.
