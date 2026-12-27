#include "../original.h"

// 00449060
/* Whether the player may skip the flyby */

void set_flyby_skippable(char param_1)

{
  if (param_1 != '\0') {
    PART(game_state,838239,1) = PART(game_state,838239,1) | 0x10;
    return;
  }
  PART(game_state,838239,1) = PART(game_state,838239,1) & 0xef;
  return;
}
