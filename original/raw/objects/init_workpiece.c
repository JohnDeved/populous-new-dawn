#include "../original.h"

// 004fc200
/* Put a vehicle that is being built at the height of the workshop platform */

void init_workpiece(T_object *object)

{
  ushort uVar1;
  uint uVar2;
  int iVar3;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  uVar2 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) {
    uVar1 = unit_type_array_building
            [object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff]->model].
            platform_height;
    iVar3 = calc_point_height(object->x,object->y);
    object->height = uVar1 + (short)iVar3;
  }
  return;
}
