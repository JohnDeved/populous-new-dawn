#include "../original.h"

// 0050c780
/* Admit one wave per tribe, round its height and play the sound */

void init_reincarnation_wave(T_object *param_1)

{
  sbyte sVar1;
  uint uVar2;
  short sVar3;
  int iVar4;

  sVar1 = param_1->tribe;
  uVar2 = game_state.tribes[sVar1].flags;
  if ((uVar2 & 1) == 0) {
    game_state.tribes[sVar1].flags = uVar2 | 1;
    if ((param_1->flags2 & 0x100000) == 0) {
      empty_unit_function(param_1);
      param_1->state = 7;
      init_object_state(param_1);
    }
    sVar3 = round_ground_height((int)param_1->height);
    param_1->height = sVar3;
    game_state.tribes[sVar1].start_height = sVar3;
    iVar4 = play_sound(param_1,0x9e,0);
    if (iVar4 != 0) {
      FUN_0048a810(iVar4,0);
      return;
    }
  }
  else {
    remove_object(param_1);
  }
  return;
}
