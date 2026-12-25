#include "../original.h"

// 004d50d0
/* Speed 0 and work animation */

void start_work_pose(T_person *param_1)

{
  short sVar1;

  sVar1 = 6;
  param_1->speed = 0;
  if (((param_1->flags2 & 0x80000) != 0) && (sVar1 = 0xc, (param_1->flags4 & 0x400) == 0)) {
    sVar1 = 2;
    param_1->flags2 = param_1->flags2 & 0xffff7fff;
  }
  set_person_animation(param_1,person_animation_rows[(uint)param_1->model + sVar1 * 9]);
  return;
}
