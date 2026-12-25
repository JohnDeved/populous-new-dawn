#include "../original.h"

// 0048c650
/* Write an attack's result code to a script variable */

void set_attack_result(T_tribe *tribe,int param_2,uint param_3)

{
  *(uint *)((int)game_state.profiles + (param_2 + tribe->index * 0xc42) * 4 + 0xa8) = param_3;
  return;
}
