#include "../original.h"

// 0049e650
/* Right click on a spell: pause, resume, only this one, or all */

void toggle_spell_charging(int param_1)

{
  T_message *pmVar1;
  byte bVar2;
  char cVar3;
  int iVar4;
  uint arg1;

  bVar2 = spell_order(*(undefined4 *)(param_1 + 99));
  if ((((byte)game_state.game_flags & 0x20) == 0) && (bVar2 != 0)) {
    arg1 = (uint)bVar2;
    cVar3 = spell_can_charge(arg1);
    if (cVar3 != '\0') {
      level_flags = level_flags | 0x800000;
      iVar4 = spell_is_unpaused((int)player_tribe,arg1);
      pmVar1 = oldest_message;
      if (iVar4 == 0) {
        for (; pmVar1 != (T_message *)0x0; pmVar1 = pmVar1->older_first_next) {
          if (pmVar1->serial == -0xff) {
            remove_message((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d);
          }
        }
      }
      if (((keys_down[0x1d] != 0) && (keys_up[0x1d] == 0)) ||
         ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))) {
        set_tribe_command(player_tribe,0x75,arg1,0);
        return;
      }
      if (((keys_down[0x2a] != 0) && (keys_up[0x2a] == 0)) ||
         ((keys_down[0x36] != 0 && (keys_up[0x36] == 0)))) {
        iVar4 = spell_is_unpaused((int)player_tribe,arg1);
        set_tribe_command(player_tribe,0x74,arg1,(uint)(iVar4 == 0));
        return;
      }
      if ((game_state.profiles[player_tribe].spells & 1 << (bVar2 & 0x1f)) != 0) {
        iVar4 = spell_is_unpaused((int)player_tribe,arg1);
        set_tribe_command(player_tribe,0x56,arg1,(uint)(iVar4 == 0));
      }
    }
  }
  return;
}
