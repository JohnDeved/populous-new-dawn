#include "panels.h"

// 0049e5c0
/* Take a spell in hand. Not with a decided level, or while the Shaman sits in a prison */
void click_spell_button(T_button *button)
{
  int spell = (uint8_t)spell_order(button->key);
  if (draw_mode == 2 || session_flags & 0x6000000 || !spell) return;
  T_object *shaman = (T_object *)game_state.tribes[player_tribe].shaman;
  if (!(game_state.game_flags & 0x20) && shaman && building_at_person(shaman, 0x13)) return;
  choose_spell_button(spell);
  enter_spell_placement();
}
