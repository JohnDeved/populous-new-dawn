#include "../original.h"

// 0048c680
/* Read a script variable */

undefined4 get_attack_result(T_tribe *tribe,int param_2)

{
  return *(undefined4 *)((int)game_state.profiles + (param_2 + tribe->index * 0xc42) * 4 + 0xa8);
}
