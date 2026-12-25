#include "../original.h"

// 004e9530
/* Apply push velocity and gravity to an object */

void step_push(T_object *param_1,T_position *param_2)

{
  short *psVar1;
  byte bVar2;
  short sVar3;
  short sVar4;
  bool bVar5;
  int iVar6;

  bVar5 = false;
  if ((param_1->flags2 & 0x2000) != 0) {
    psVar1 = &param_1->push_x;
    bVar2 = param_1->physics;
    bVar5 = true;
    sVar3 = movement_types[bVar2].x1;
    iVar6 = (int)sVar3;
    sVar4 = movement_types[bVar2].y1;
    if ((int)*psVar1 < -iVar6) {
      *psVar1 = -sVar3;
    }
    if (iVar6 < *psVar1) {
      *psVar1 = sVar3;
    }
    if ((int)param_1->push_y < -iVar6) {
      param_1->push_y = -sVar3;
    }
    if (iVar6 < param_1->push_y) {
      param_1->push_y = sVar3;
    }
    if ((int)param_1->push_height < -(int)sVar4) {
      param_1->push_height = -sVar4;
    }
    if ((int)sVar4 < (int)param_1->push_height) {
      param_1->push_height = sVar4;
    }
    param_2->x = param_2->x + *psVar1;
    param_2->height = param_2->height + param_1->push_height;
    param_2->y = param_2->y + param_1->push_y;
    param_1->push_height = param_1->push_height - movement_types[bVar2].sink_limit;
    if ((movement_types[bVar2].field_0x18 & 4) == 0) {
      bounce_off_obstacle(param_1,param_2,'\0');
    }
  }
  if (bVar5) {
    if ((param_1->flags2 & 2) == 0) {
      iVar6 = calc_point_height(param_2->x,param_2->y);
      if (param_2->height < (short)iVar6) {
        param_2->height = (short)iVar6;
      }
    }
    move_object(param_1,param_2);
  }
  return;
}
