// The tutorial, level 79.
#include "level/level.h"
#include "records/state.h"

constexpr i32 always_full = 1000000;

// 004b1f10
/** The original also frees four buttons of windows that only it has. */
HOOKABLE void step_tutorial() {
  if (has(LoadFlag::tutorial)) tribe_of(TribeId::dakini).mana = always_full;
}
