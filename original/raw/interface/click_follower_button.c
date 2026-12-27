#include "panels.h"

// 004a0f00
/* Pick people of one class: one, five with Ctrl, all with Shift */
void click_follower_button(T_button *button)
{
  int model = button->key;
  if (draw_mode == 2) return;
  if (model == 7) {
    if (!game_state.tribes[player_tribe].shaman) return;
    game_state.tribes[0].flags |= 0x800;
    select_people_of_kind(shift_is_down(), 0, model, 0);
    return;
  }
  select_people_of_kind(shift_is_down() ? 1 : ctrl_is_down() ? 5 : 0, 0, model, 0);
}
