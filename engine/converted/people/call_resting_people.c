#include "../original.h"

// 004e0270
/* Shaman, every 8 turns: one resting neighbour turns to her. Also used by state 42 with limit 200
    */

void call_resting_people(T_object *shaman,int limit)

{
  sbyte tribe;
  byte substate;
  T_object *object;
  byte x;
  byte y;
  ushort angle;
  uint flags;
  uint dx;
  uint dy;
  int called;
  int i;
  struct { T_cell *cell; ushort at; } around[9];

  if (((shaman->counter & 7) == 0) && (shaman->model == 7)) {
    x = (byte)(shaman->x >> 8) & 0xfe;
    y = (byte)(shaman->y >> 8) & 0xfe;
    around[0].at = CONCAT11(y + 2,x - 2);
    around[1].at = CONCAT11(y + 2,x);
    around[2].at = CONCAT11(y + 2,x + 2);
    around[3].at = CONCAT11(y,x + 2);
    around[4].at = CONCAT11(y - 2,x + 2);
    around[5].at = CONCAT11(y - 2,x);
    around[6].at = CONCAT11(y - 2,x - 2);
    around[7].at = CONCAT11(y,x - 2);
    around[8].at = CONCAT11(y,x);
    for (i = 0; i < 9; i = i + 1) {
      around[i].cell = (T_cell *)((byte *)game_state.cells +
                                  ((around[i].at & 0xfe) * 2 | around[i].at & 0xfe00) * 4);
    }
    called = 0;
    tribe = shaman->tribe;
    i = 0;
    do {
      if (limit <= called) {
        return;
      }
      for (object = object_by_id[(short)around[i].cell->first_object]; object != (T_object *)0x0;
          object = object_by_id[object->cell_next]) {
        if ((((object->class == 1) && (object->tribe == tribe)) && (object != shaman)) &&
           ((object->state == 0x13 &&
            (((substate = object->substate, substate == 5 || (substate == 7)) || (substate == 8)))))) {
          object->substate = 9;
          object->flags2 = object->flags2 | 0x40000000;
          dx = (uint)(ushort)(shaman->x - object->x);
          dy = (uint)(ushort)(shaman->y - object->y);
          if (0x7fff < dx) {
            dx = dx - 0x10000;
          }
          if (0x7fff < dy) {
            dy = dy - 0x10000;
          }
          called = called + 1;
          angle = calc_angle(dx,-dy);
          release_route(object);
          flags = object->flags2;
          object->flags2 = flags | 0x80;
          object->flags2 = flags | 0x1080;
          object->turn_to_x = angle & 0x7ff;
          if (limit <= called) break;
        }
      }
      i = i + 1;
    } while (i < 9);
  }
  return;
}
