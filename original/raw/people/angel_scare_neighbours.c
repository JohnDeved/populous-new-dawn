#include "../original.h"

static const sbyte neighbours[9][2] = {
  {-2,2}, {0,2}, {2,2}, {2,0}, {2,-2}, {0,-2}, {-2,-2}, {-2,0}, {0,0}
};

// 004db5e0
/* Everybody of another tribe in the 9 cells around the target goes into panic state 26, not Shamans
   and Angels */

int angel_scare_neighbours(T_object *angel,T_object *target)

{
  T_object *person;
  byte cell_x;
  byte cell_y;
  ushort cell;
  ushort angle;
  uint dx;
  uint dy;
  uint random;
  int scared;
  int i;

  cell_x = (byte)(target->x >> 8) & 0xfe;
  cell_y = (byte)(target->y >> 8) & 0xfe;
  scared = 0;
  i = 0;
  do {
    cell = CONCAT11(cell_y + neighbours[i][1],cell_x + neighbours[i][0]);
    for (person = object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
        person != (T_object *)0x0; person = object_by_id[person->cell_next]) {
      if (((person->class == 1) && (angel->tribe != person->tribe)) &&
         ((person_types[person->model].flags & 0x100) == 0)) {
        dx = (uint)(ushort)(target->x - angel->x);
        dy = (uint)(ushort)(target->y - angel->y);
        if (0x7fff < dx) {
          dx = dx - 0x10000;
        }
        if (0x7fff < dy) {
          dy = dy - 0x10000;
        }
        angle = calc_angle(dx,-dy);
        random = game_state.random * 0x24a1 + 0x24df;
        random = random >> 0xd | random << 0x13;
        game_state.random = random;
        scared = scared + 1;
        if ((person->flags2 & 0x100000) == 0) {
          person->field_0x7d = person->state;
          empty_unit_function(person);
          person->state = 0x1a;
          init_object_state(person);
        }
        release_route(person);
        person->flags2 = person->flags2 | 0x1080;
        person->turn_x = (short)(random % 0x38e) + -0x1c7 + (angle & 0x7ff) & 0x7ff;
      }
    }
    i = i + 1;
  } while (i < 9);
  return scared;
}
