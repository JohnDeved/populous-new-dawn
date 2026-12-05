# Original remaining-person lookup when leaving a training school

Selected entry `004077e0` is an original object-slot lookup: zero index returns null; a nonzero index reads the object table and rejects either the retirement bit or class zero. Native school exit calls this leaf at `004075af`; a null or foreign-tribe result skips the assignment bit change at `004075c3`.

The live training-school exit adapter was exercised by ejecting one ordinary Brave from a controlled school with four remaining residents. An eligible same-tribe resident gained the assignment bit. Same-world retired, zero-class and foreign-tribe controls remained unassigned. Distinct test mutations removing the zero-class and retirement guards each fail. The exact original executable was inspected statically and not run.

This is Partial only for the tested training-school exit consumer. It establishes neither the native pool and pointer ABI nor a general person-order lookup, all other callers, ordinary playthrough, rendering, or new gameplay behavior.
