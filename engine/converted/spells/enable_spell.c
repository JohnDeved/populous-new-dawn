#include "../original.h"

// 004c2c40
/* Allow a spell for a tribe */

void enable_spell(byte spell_type,int tribe_num)

{
  game_state.profiles[tribe_num].spells =
       game_state.profiles[tribe_num].spells | 1 << (spell_type & 0x1f);
  return;
}
