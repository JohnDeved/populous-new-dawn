#include "../original.h"

// 00513620
/* Set up effect 84 */

void init_random_sprite_effect(T_object *param_1)

{
  int iVar1;
  uint uVar2;

  iVar1 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar1) {
    param_1->height = (short)iVar1;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0xb;
    init_object_state(param_1);
  }
  uVar2 = cosmetic_random * 0x24a1 + 0x24df;
  cosmetic_random = uVar2 >> 0xd | uVar2 * 0x80000;
  set_object_model(&param_1->sprite,0,(short)((ulonglong)cosmetic_random % 0xc) + 0x219);
  *(undefined2 *)&param_1->field_0x6c = 1;
  param_1->speed = 0;
  return;
}
