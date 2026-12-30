#include "../original.h"

// 004d8300
/* State 23 entry: first conversion wait, half of the normal one, give or take a sixteenth */

void start_listening(T_person *param_1)

{
  int iVar1;
  uint uVar2;
  uint uVar3;

  iVar1 = conversion_turns;
  if ((PART(load_level_flags,3,1) & 4) == 0) {
    iVar1 = conversion_turns >> 1;
  }
  uVar3 = iVar1 >> 3;
  param_1->timer = (short)iVar1;
  if (uVar3 != 0) {
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
    param_1->timer = param_1->timer + ((short)(game_state.random % uVar3) - (short)((int)uVar3 / 2))
    ;
  }
  select_person_and_crew(param_1,'\0',0);
  uVar3 = param_1->flags2;
  param_1->flags4 = param_1->flags4 | 0x80;
  param_1->flags2 = uVar3 | 0x200000;
  param_1->flags2 = uVar3 | 0x200200;
  param_1->flags2 = uVar3 & 0xfdffffff | 0x200200;
  return;
}
