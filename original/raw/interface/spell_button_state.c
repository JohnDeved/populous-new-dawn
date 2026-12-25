#include "panels.h"

// 004c3110
/* State of a spell button: 3 at least one shot, or known while the tribe has flag 8. 1 known
   without a shot. 0 neither. While land is being shaped only shots count */
char spell_button_state(byte spell)
{
  int tribe = game_state.tribes[player_tribe].index;
  int shots = game_state.profiles[tribe].spell_stock[spell] & 15;
  if (game_state.game_flags & 0x20) return spell_table[spell].shaping_max_stock && shots ? 3 : 0;
  if (shots) return 3;
  if (!(game_state.profiles[tribe].spells & 1 << (spell & 31))) return 0;
  return game_state.tribes[tribe].flags & 8 ? 3 : 1;
}
