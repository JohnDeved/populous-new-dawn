#include "../original.h"

// 00466190
/* Find a free landing point beside a vehicle, trying up to eight directions */

undefined4 find_vehicle_exit(T_object *object,ushort *param_2)

{
  ushort uVar1;
  char cVar2;
  ushort uVar3;
  ushort uVar4;
  uint uVar5;
  int iVar6;
  undefined1 local_b;
  undefined2 local_a;
  T_position local_8;

  local_b = 1;
  local_8.height = object->height;
  uVar3 = object->angle;
  local_8.x = object->x;
  local_8.y = object->y;
  local_a = CONCAT11((char)(object->y >> 8),(char)(local_8.x >> 8));
  iVar6 = ((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4;
  uVar1 = unit_type_array_vehicle[object->model].flags;
  if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) == 0) {
    move_by_angle(&local_8,uVar3,(-(ushort)((uVar1 & 1) == 0) & 0xfe00) + 0x400);
  }
  else {
    uVar3 = local_8.x & 0xfe00;
    uVar4 = local_8.y & 0xfe00;
    local_8.y = uVar4 + 0x100;
    local_8.x = uVar3 + 0x100;
    switch((short)terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].shore_direction)
    {
    case 1:
      local_8.y = uVar4 - 0x80;
      local_8.x = uVar3 - 0x80;
      break;
    case 2:
      local_8.x = uVar3 - 0x80;
      break;
    case 3:
      local_8.y = uVar4 + 0x280;
      local_8.x = uVar3 - 0x80;
      break;
    case 4:
      local_8.y = uVar4 + 0x280;
      break;
    case 5:
      local_8.y = uVar4 + 0x280;
      local_8.x = uVar3 + 0x280;
      break;
    case 6:
      local_8.x = uVar3 + 0x280;
      break;
    case 7:
      local_8.x = uVar3 + 0x280;
    case 0:
      local_8.y = local_8.y - 0x180;
    }
    uVar3 = ((short)terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].shore_direction
             + 4U & 7) << 8;
  }
  uVar5 = standing_collision(&local_8.x,'\x01');
  if ((char)uVar5 != '\0') {
    iVar6 = 0;
    uVar5 = 0;
    do {
      if (uVar5 != 0) goto LAB_0046637d;
      local_8.height = object->height;
      uVar3 = uVar3 + 0x100 & 0x7ff;
      local_8.x = object->x;
      local_8.y = object->y;
      move_by_angle(&local_8,uVar3,(-(ushort)((uVar1 & 1) == 0) & 0xff00) + 0x400);
      cVar2 = standing_collision(&local_8.x,'\x01');
      uVar5 = (uint)(cVar2 == '\0');
      iVar6 = iVar6 + 1;
    } while (iVar6 < 7);
    if (uVar5 == 0) {
      local_b = 0;
      PART(uVar5,0,2) = object->x;
      PART(uVar5,2,2) = object->y;
      PART(local_8,0,4) = uVar5;
    }
  }
LAB_0046637d:
  *param_2 = local_8.x;
  param_2[1] = local_8.y;
  return CONCAT31((int3)(CONCAT22((short)(uVar5 >> 0x10),local_8.x) >> 8),local_b);
}
