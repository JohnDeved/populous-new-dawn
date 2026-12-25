#include "../original.h"

// 004fc790
/* Point and height offset for a reward: Vault socket, outside a building, or in place */

undefined4 reward_display_point(T_object *object,uint *pos)

{
  T_building *building;
  ushort building_id;
  uint cell_index;
  undefined4 extra_height;
  undefined4 point;
  T_position cell;

  PART(point,0,2) = object->x;
  PART(point,2,2) = object->y;
  extra_height = 800;
  cell.x = CONCAT11((char)((ushort)PART(point,2,2) >> 8),(char)((ushort)(undefined2)point >> 8));
  cell_index = (cell.x & 0xfe) * 2 | cell.x & 0xfe00;
  building_id = (&game_state.cells[0].building)[cell_index * 2] & 0x3ff;
  if (building_id != 0) {
    building = (T_building *)object_by_id[building_id];
    if (((*(byte *)((int)&game_state.cells[0].flags + cell_index * 4 + 1) & 2) == 0) ||
       (building->model != 0x12)) {
      if (building->class == 9) {
        building_plan_outside_point(building,(short *)&point);
      }
      else {
        building_outside_point(building,(short *)&point);
      }
    }
    else {
      extra_height = building_socket_point(building,'\x01',&cell);
      point = CONCAT22(cell.y,cell.x);
    }
  }
  *pos = point;
  return extra_height;
}
