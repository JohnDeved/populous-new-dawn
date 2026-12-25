#include "../original.h"

// 004dda20
/* Height profile of 1536 units along an angle */

void measure_ground_ahead(T_object *object,ushort param_2,int *param_3,ushort *param_4)

{
  short sVar1;
  int iVar2;
  uint uVar3;
  uint uVar4;
  int iVar5;
  int iVar6;
  T_position local_18;
  undefined4 local_10;
  short local_c;
  int local_8;
  int local_4;

  PART(local_10,0,2) = object->x;
  PART(local_10,2,2) = object->y;
  local_18.height = object->height;
  local_8 = (int)object->height;
  iVar6 = 0;
  uVar4 = 0;
  local_4 = 8;
  iVar5 = 0xc0;
  local_18.x = (ushort)local_10;
  local_18.y = PART(local_10,2,2);
  local_c = local_18.height;
  do {
    move_by_angle(&local_18,param_2,0xc0);
    sVar1 = height_of_thing_at(CONCAT22(local_18.y,local_18.x),CONCAT22(local_18.height,local_18.y))
    ;
    iVar2 = sVar1 - local_8;
    iVar6 = iVar6 + iVar2;
    if (iVar2 == 0) {
      uVar3 = 0x200;
    }
    else if (iVar2 < 1) {
      uVar3 = calc_angle(iVar5,iVar2);
      uVar3 = uVar3 & 0x7ff;
    }
    else {
      uVar3 = calc_angle(iVar5,-iVar2);
      uVar3 = 0x400 - (uVar3 & 0xffff) & 0x7ff;
    }
    if (uVar4 <= uVar3) {
      local_10 = CONCAT22(local_18.y,local_18.x);
      local_c = local_18.height;
      uVar4 = uVar3;
    }
    iVar5 = iVar5 + 0xc0;
    local_4 = local_4 + -1;
  } while (local_4 != 0);
  *param_3 = iVar6 + 0x2000;
  *param_4 = (ushort)local_10;
  param_4[1] = PART(local_10,2,2);
  return;
}
