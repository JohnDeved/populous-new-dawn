#include "../original.h"

// 00511ef0
/* Set up effect 17, 1024 above the ground */

void init_lightning_strike(T_object *param_1)

{
  short sVar1;
  bool bVar2;
  ushort uVar3;
  int iVar4;

  bVar2 = true;
  iVar4 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar4;
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  param_1->height = param_1->height + 0x400;
  sVar1 = param_1->height;
  uVar3 = param_1->y;
  param_1->turn_to_x = param_1->x;
  param_1->turn_to_y = uVar3;
  *(short *)&param_1->field_0x5b = sVar1;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x12;
    init_object_state(param_1);
  }
  if (((param_1->flags4 & 0x40000000) != 0) && ((param_1->flags3 & 4) == 0)) {
    bVar2 = false;
  }
  if (bVar2) {
    FUN_004a2950(param_1);
  }
  return;
}
