#include "../original.h"

// 004e68e0
/* Start a task that gives the Shaman a number of guards, unless one exists */

void request_shaman_guard(T_tribe *param_1,uint param_2)

{
  int iVar1;
  T_object *poVar2;

  iVar1 = count_tasks_of_type(param_1,0x1c);
  if (iVar1 < 1) {
    iVar1 = find_free_task(param_1);
    if (iVar1 != -1) {
      poVar2 = tribe_get_shaman(param_1);
      if (poVar2 != (T_object *)0x0) {
        set_task(param_1,iVar1,0x1c,param_2,0,0,0);
        param_1->tasks[iVar1].shares[0] = game_state.computer_attributes[param_1->index][0xb];
        param_1->tasks[iVar1].shares[1] = game_state.computer_attributes[param_1->index][0xc];
        param_1->tasks[iVar1].shares[2] = game_state.computer_attributes[param_1->index][0xd];
        param_1->tasks[iVar1].shares[3] = game_state.computer_attributes[param_1->index][0x10];
        param_1->tasks[iVar1].shares[4] = game_state.computer_attributes[param_1->index][0x11];
      }
    }
  }
  return;
}
