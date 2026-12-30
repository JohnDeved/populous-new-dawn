#include "panels.h"

// 004a1010
/* Move the camera to the next person of a class */
void visit_follower(T_button *button)
{
  if (button->key == 7 && game_state.tribes[player_tribe].shaman) game_state.tribes[0].flags |= 0x1000;
  focus_next_person(button->key, 0, shift_is_down());
}
