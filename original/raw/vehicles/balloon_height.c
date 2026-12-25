#include "../original.h"

// 00466cf0
/* Height a balloon wants at a point */

int balloon_height(T_object *object,ushort *param_2)

{
  int iVar1;
  undefined2 local_2;

  iVar1 = calc_point_height(*param_2,param_2[1]);
  local_2 = CONCAT11((char)(param_2[1] >> 8),(char)(*param_2 >> 8));
  if (((&game_state.cells[0].flags)[(local_2 & 0xfe) * 2 | local_2 & 0xfe00] & 0x202) != 0) {
    return (int)(short)iVar1 + (int)unit_type_array_vehicle[object->model].height_over_buildings;
  }
  return (int)(short)iVar1 + (int)unit_type_array_vehicle[object->model].height;
}
