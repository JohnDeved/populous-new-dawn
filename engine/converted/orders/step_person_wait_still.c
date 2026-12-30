#include "../original.h"

// 00439240
/* Wait without turning */

bool step_person_wait_still(T_person *param_1)

{
  short *psVar1;

  if ((param_1->assignment & 0x10) != 0) {
    param_1->assignment = param_1->assignment & 0xffef;
    stop_person_movement(param_1);
  }
  psVar1 = &param_1->timer;
  *psVar1 = *psVar1 + -1;
  return *psVar1 == 0;
}
