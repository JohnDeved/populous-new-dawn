#include "../original.h"

// 004e5b60
/* Before the producers: start task 9 */

undefined4 request_intruder_search(T_tribe *param_1,int param_2)

{
  int iVar1;
  uint uVar2;
  uint uVar3;

  iVar1 = can_start_task(param_1,9,0);
  if (iVar1 != 0) {
    iVar1 = has_defense_marker(param_1);
    if (iVar1 == 0) {
      uVar2 = computer_base_cell(param_1);
      if (param_1->base_set == 0) {
        uVar3 = 7;
      }
      else {
        uVar3 = (uint)param_1->base_radius;
        if (uVar3 == 0) {
          uVar3 = 1;
        }
      }
    }
    else {
      uVar3 = (uint)param_1->defense_marker_radius;
      uVar2 = (uint)level_header.markers[param_1->defense_marker];
    }
    set_task(param_1,param_2,9,uVar3,uVar2 & 0xffff,0,0);
    return 1;
  }
  return 0;
}
