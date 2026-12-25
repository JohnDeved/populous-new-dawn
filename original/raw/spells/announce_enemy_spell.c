#include "../original.h"

// 004c3230
/* Tell the player which spell an enemy cast */

void announce_enemy_spell(undefined4 param_1,int param_2,undefined4 param_3)

{
  char cVar1;

  if ((((sbyte)param_1 != player_tribe) && (spell_table[param_2].announce != 0)) &&
     (((byte)session_flags_2 & 8) == 0)) {
    cVar1 = add_message(4);
    if (cVar1 != -1) {
      set_message_spell(cVar1,param_2,param_1);
      set_message_place(cVar1,param_3,0xffffffff);
    }
  }
  return;
}
