#include "../original.h"

// 004055f0
/* Every 16 turns order one idle person near the door into a hut or a computer tower */

void call_people_inside(T_building *building)

{
  bool wanted;
  bool ordered;
  char x;
  char y;
  int shape;
  int n;
  ushort cell;
  T_person *person;
  ushort door [2];
  T_position point;
  ushort around [9];
  T_cell *cells [9];

  wanted = false;
  if (((int)building->inside + (int)building->entering <
       (int)(uint)unit_type_array_building[building->model].slots) &&
     ((building->flags3 & 0x40) == 0)) {
    wanted = true;
  }
  if (((byte)game_state.game_flags & 8) != 0) {
    wanted = false;
  }
  if (building->model == 4) {
    if (((wanted) && ((building->counter & 0xf) == 0)) &&
       (game_state.tribes[building->tribe].player_type == 1)) {
      shape = objs0_mem[(short)building->sprite].shapes
              [(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      door[0] = building->anchor_x + (ushort)shapes[shape].origin_x * -0x100 +
                shapes[shape].outside_x * 0x40;
      door[1] = building->anchor_y + (ushort)shapes[shape].origin_y * -0x100 +
                shapes[shape].outside_y * 0x40;
      cell = CONCAT11((char)(door[1] >> 8),(char)(door[0] >> 8));
      ordered = false;
      cells[0] = game_state.cells + ((cell & 0xfe) >> 1 | (cell & 0xfe00) >> 2);
      if (cells[0]->first_object != 0) {
        person = (T_person *)object_by_id[(short)cells[0]->first_object];
        while ((person != (T_person *)0x0 && (!ordered))) {
          if ((((person->class == 1) && ((person->model != 2 && (person->tribe == building->tribe)))
               ) && ((person->flags2 & 0x800000) == 0)) &&
             ((((person->vehicle == 0 && (is_person_available(person) != 0)) &&
               (person->speed == 0)) &&
              ((0x10 < person->idle_turns && (order_enter_building(person,(int)building) != 0)))))) {
            ordered = true;
          }
          person = (T_person *)object_by_id[person->cell_next];
        }
      }
    }
  }
  else if ((wanted) && ((building->counter & 0xf) == 0)) {
    if (building->class == 9) {
      building_plan_outside_point(building,door);
    }
    else {
      shape = objs0_mem[(short)building->sprite].shapes
              [(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      door[0] = building->anchor_x + (ushort)shapes[shape].origin_x * -0x100 +
                shapes[shape].outside_x * 0x40;
      door[1] = building->anchor_y + (ushort)shapes[shape].origin_y * -0x100 +
                shapes[shape].outside_y * 0x40;
    }
    point.x = door[0];
    point.y = door[1];
    point.height = 0;
    move_by_angle(&point,building->angle + 0x200 & 0x7ff,0x200);
    x = (byte)(point.x >> 8) & 0xfe;
    y = (byte)(point.y >> 8) & 0xfe;
    /* the cells around the point, the point itself last */
    around[0] = CONCAT11(y + 2,x - 2);
    around[1] = CONCAT11(y + 2,x);
    around[2] = CONCAT11(y + 2,x + 2);
    around[3] = CONCAT11(y,x + 2);
    around[4] = CONCAT11(y - 2,x + 2);
    around[5] = CONCAT11(y - 2,x);
    around[6] = CONCAT11(y - 2,x - 2);
    around[7] = CONCAT11(y,x - 2);
    around[8] = CONCAT11(y,x);
    for (n = 0; n < 9; n = n + 1) {
      cells[n] = game_state.cells + ((around[n] & 0xfe) >> 1 | (around[n] & 0xfe00) >> 2);
    }
    ordered = false;
    for (n = 0; n < 9 && !ordered; n = n + 1) {
      person = (T_person *)object_by_id[(short)cells[n]->first_object];
      while ((person != (T_person *)0x0 && (!ordered))) {
        if ((((person->class == 1) &&
             (((person->tribe == building->tribe && (person->model == 2)) &&
              ((person->flags2 & 0x800000) == 0)))) &&
            (((person->vehicle == 0 && (is_person_available(person) != 0)) &&
             (person->speed == 0)))) &&
           ((0x10 < person->idle_turns && (order_enter_building(person,(int)building) != 0)))) {
          ordered = true;
        }
        person = (T_person *)object_by_id[person->cell_next];
      }
    }
    building->last_activity = game_state.turn;
  }
  return;
}
