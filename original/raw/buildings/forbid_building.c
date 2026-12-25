#include "../original.h"

// 00408e50
/* Take every permission for a model away */

void forbid_building(byte param_1,int param_2)

{
  uint *puVar1;
  uint uVar2;

  uVar2 = ~(1 << (param_1 & 0x1f));
  puVar1 = &game_state.profiles[param_2].buildings;
  *puVar1 = *puVar1 & uVar2;
  puVar1 = &game_state.profiles[param_2].buildings_single_use;
  *puVar1 = *puVar1 & uVar2;
  puVar1 = &game_state.profiles[param_2].buildings_extra;
  *puVar1 = *puVar1 & uVar2;
  return;
}
