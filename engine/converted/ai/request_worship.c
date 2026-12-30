#include "../original.h"

// 004e66e0
/* Script: worship at the Stone Head near a marker */

void request_worship(T_tribe *param_1,uint param_2,uint param_3)

{
  int index;

  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0x1a,param_2,param_3,0,0);
    param_1->tasks[index].shares[0] = game_state.computer_attributes[param_1->index][0xb];
    param_1->tasks[index].shares[1] = game_state.computer_attributes[param_1->index][0xc];
    param_1->tasks[index].shares[2] = game_state.computer_attributes[param_1->index][0xd];
    param_1->tasks[index].shares[3] = game_state.computer_attributes[param_1->index][0x10];
    param_1->tasks[index].shares[4] = game_state.computer_attributes[param_1->index][0x11];
    param_1->tasks[index].shares[5] = game_state.computer_attributes[param_1->index][0x13];
  }
  return;
}
