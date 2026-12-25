#include "../original.h"

// 004d3ff0
/* Animation by row and model. In the air always row 12 (thrown) or 2 */

uint32_t set_person_animation_row(T_person *param_1,short param_2)

{
  if ((param_1->flags2 & 0x80000) != 0) {
    if ((param_1->flags4 & 0x400) == 0) {
      param_1->flags2 = param_1->flags2 & 0xffff7fff;
      param_2 = 2;
    }
    else {
      param_2 = 0xc;
    }
  }
  set_person_animation(param_1,person_animation_rows[(uint)param_1->model + param_2 * 9]);
  return;
}
