#include "../original.h"

// 004e5810
/* Producer: gather wood, if switched on */

undefined4 request_timber(T_tribe *param_1,int param_2)

{
  int iVar1;
  uint uVar2;
  uint uVar3;

  iVar1 = can_start_task(param_1,1,0);
  if (iVar1 != 0) {
    iVar1 = gathers_timber(param_1);
    if (iVar1 != 0) {
      uVar2 = (uint)param_1->timber_centre;
      if (param_1->timber_centre == 0) {
        uVar2 = computer_base_cell(param_1);
      }
      uVar3 = (uint)param_1->timber_inner_radius;
      set_task(param_1,param_2,1,uVar2 & 0xffff,(uVar3 - 1) * uVar3 * 4,
               ((1 - uVar3) * uVar3 +
               (param_1->timber_outer_radius + 1) * (uint)param_1->timber_outer_radius) * 4 - 1,0);
      *(undefined1 *)&param_1->tasks[param_2].elapsed = 1;
      return 1;
    }
  }
  return 0;
}
