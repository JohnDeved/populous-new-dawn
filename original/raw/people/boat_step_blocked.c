#include "../original.h"

static const sbyte neighbours[9][2] = {
  {-2,2}, {0,2}, {2,2}, {2,0}, {2,-2}, {0,-2}, {-2,-2}, {-2,0}, {0,0}
};

// 00517b10
/* 0 free, 5 land, 6 another moving boat within 384 units */

char boat_step_blocked(T_object *boat,ushort *point)

{
  T_object *other;
  T_position position;
  byte cell_x;
  byte cell_y;
  ushort cell;
  char blocked;
  int i;

  position.x = point[0];
  position.y = point[1];
  cell_x = (byte)(position.x >> 8) & 0xfe;
  cell_y = (byte)(position.y >> 8) & 0xfe;
  cell = CONCAT11(cell_y,cell_x);
  if ((terrain_categories
       [(&game_state.cells[0].category)[((cell & 0xfe) * 2 | cell & 0xfe00) * 4] & 0xf].kind & 1) !=
      0) {
    return 5;
  }
  blocked = 0;
  i = 0;
  do {
    if (blocked != 0) {
      return blocked;
    }
    cell = CONCAT11(cell_y + neighbours[i][1],cell_x + neighbours[i][0]);
    for (other = object_by_id
                 [(short)(&game_state.cells[0].first_object)
                         [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
        other != (T_object *)0x0; other = object_by_id[other->cell_next]) {
      if ((((other->class == 4) && (boat != other)) && (other->field_0x9f == '\0')) &&
         (((1 < other->speed && ((unit_type_array_vehicle[other->model].flags & 1) == 0)) &&
          (calc_squared_distance_toroidal(&position,(T_position *)&other->x) < 0x24001)))) {
        blocked = 6;
        break;
      }
    }
    i = i + 1;
  } while (i < 9);
  return blocked;
}
