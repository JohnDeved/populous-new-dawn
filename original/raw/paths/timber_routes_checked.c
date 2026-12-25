#include "../original.h"

// 00493540
/* True when no candidate of a wood search waits for a route check */

undefined1 timber_routes_checked(char param_1)

{
  undefined1 uVar1;

  uVar1 = 0;
  if ((param_1 != -1) && (game_state.timber_searches[param_1].unchecked_count < 1)) {
    uVar1 = 1;
  }
  return uVar1;
}
