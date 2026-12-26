#include "pointed.h"

// 004fee90
/* Condition for the group keys */
int group_keys_allowed(void)
{
  return !(game_state.game_flags & 0x20) && draw_mode != 2 && !world_view_step && pointer_tool != BOX_TOOL &&
         pointer_tool != PRESS_PERSON;
}
