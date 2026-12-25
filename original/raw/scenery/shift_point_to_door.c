#include "../original.h"

// 004a8ce0
/* Move a point on the cell in front of a door 200 units toward that building. */

void shift_point_to_door(ushort *point)

{
  T_building *building;
  byte x;
  byte y;
  uint cell;
  short shift_x;
  short shift_y;
  int side;
  ushort at;
  ushort door [2];

  side = 0;
  at = CONCAT11((char)(point[1] >> 8),(char)(*point >> 8)) & 0xfefe;
  do {
    x = (byte)at;
    y = (byte)(at >> 8);
    switch(side) {
    case 0:
      shift_x = 0;
      shift_y = 200;
      y = y + 2;
      break;
    case 1:
      x = x + 2;
      shift_x = 200;
      shift_y = 0;
      break;
    case 2:
      shift_x = 0;
      shift_y = -200;
      y = y - 2;
      break;
    case 3:
      x = x - 2;
      shift_x = -200;
      shift_y = 0;
    }
    cell = (x & 0xfe) * 2 | CONCAT11(y,0) & 0xfe00;
    if (((*(byte *)((int)&game_state.cells[0].flags + cell * 4 + 1) & 6) != 0) &&
       (building = (T_building *)object_by_id[(&game_state.cells[0].building)[cell * 2] & 0x3ff],
       building != (T_building *)0x0)) {
      if (building->class == 9) {
        building_plan_outside_point((int)building,(short *)door);
      }
      else {
        building_outside_point(building,(short *)door);
      }
      if ((((*point ^ door[0]) & 0xfe00) == 0) && (((point[1] ^ door[1]) & 0xfe00) == 0)) {
        *point = *point + shift_x;
        point[1] = point[1] + shift_y;
        return;
      }
    }
    side = side + 1;
    if (3 < side) {
      return;
    }
  } while( true );
}
