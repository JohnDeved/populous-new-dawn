#include "../original.h"

// 00432520
/* Replace a point inside a building by the point outside its door */

void move_point_out_of_building(undefined4 param_1,short *param_2)

{
  uint uVar1;
  undefined2 local_2;

  local_2 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8));
  uVar1 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar1 * 4 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar1 * 2] & 0x3ff],param_2)
    ;
  }
  return;
}
