#include "../original.h"

// 004baab0
/* Whether a person may attack this plan: not a computer tower plan */

undefined1 may_attack_plan(int param_1,int param_2)

{
  undefined1 uVar1;

  uVar1 = 1;
  if (game_state.tribes[*(char *)(param_2 + 0x2f)].player_type == 1) {
    if (*(char *)(param_1 + 0x9e) == '\x04') {
      return 0;
    }
  }
  else if ((*(byte *)(param_2 + 0xe) & 0x80) != 0) {
    uVar1 = 0;
  }
  return uVar1;
}
