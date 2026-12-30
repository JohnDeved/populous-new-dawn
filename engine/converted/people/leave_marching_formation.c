#include "../original.h"

// 00501be0
/* Clear the member flag and walk normally again */

void leave_marching_formation(T_person *param_1)

{
  if ((param_1->assignment & 0x20) != 0) {
    param_1->assignment = param_1->assignment & 0xffdf;
    start_walking(param_1);
  }
  return;
}
