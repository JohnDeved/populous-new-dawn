#include "panels.h"

// 0049e800
/* State and tooltip of a spell button. `picture` says whether it shows anything */
void refresh_spell_button(T_button *button)
{
  int spell = (uint8_t)spell_order(button->key);
  button->visible = 1;
  button->enabled = 0;
  button->state = 0;
  button->picture = 0;
  button->tooltip = 0;
  if (!spell) return;
  if ((button->state = spell_button_state(spell))) {
    button->enabled = 1;
    button->tooltip = game_state.game_flags & 0x20 ? spell_table[spell].shaping_tooltip_text
                                                   : spell_table[spell].tooltip_text;
  } else if ((button->state = spell_reward_state(spell))) {
    button->tooltip = 0x342;
  }
  button->picture = button->state != 0;
}
