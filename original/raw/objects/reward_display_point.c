#include "../original.h"

// 004fc790
/* Point and height offset for a reward: Vault socket, outside a building, or in place */

undefined4 reward_display_point(T_object *object,uint *pos)

{
  T_building *building;
  ushort uVar1;
  uint uVar2;
  undefined4 uVar3;
  undefined4 local_c;
  T_position local_8;

  PART(local_c,0,2) = object->x;
  PART(local_c,2,2) = object->y;
  uVar3 = 800;
  local_8.x = CONCAT11((char)((ushort)PART(local_c,2,2) >> 8),(char)((ushort)(undefined2)local_c >> 8));
  uVar2 = (local_8.x & 0xfe) * 2 | local_8.x & 0xfe00;
  uVar1 = (&game_state.cells[0].building)[uVar2 * 2] & 0x3ff;
  if (uVar1 != 0) {
    building = (T_building *)object_by_id[uVar1];
    if (((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) == 0) ||
       (building->model != 0x12)) {
      if (building->class == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,(short *)&local_c);
      }
    }
    else {
      uVar3 = building_socket_point(building,'\x01',&local_8);
      local_c = CONCAT22(local_8.y,local_8.x);
    }
  }
  *pos = local_c;
  return uVar3;
}
