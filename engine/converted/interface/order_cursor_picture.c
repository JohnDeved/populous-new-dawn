#include "../original.h"

// 0047beb0
/* Arrow, or arrow with the number of planned orders */

int order_cursor_picture(void)

{
  sbyte sVar1;

  if ((click_choices[click_choice] != 0) &&
     (sVar1 = game_state.tribes[player_tribe].staged_count, sVar1 != 0)) {
    return sVar1 + 0xe;
  }
  return 0xe;
}
