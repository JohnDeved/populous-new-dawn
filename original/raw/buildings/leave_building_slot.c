#include "../original.h"

// 00407490
/* WARNING: Removing unreachable block (ram,0x0040772a) */
/* WARNING: Removing unreachable block (ram,0x00407734) */
/* Put an occupant back on the ground outside the door */

T_object * leave_building_slot(T_object *object,int location)

{
  T_object *found;
  ushort bearing;
  short *slot;
  int n;
  T_object *trainee;
  uint dy;
  T_person *person;
  ushort *puVar7;
  uint dx;
  undefined4 door;
  T_position spot;
  int i;

  person = (T_person *)0x0;
  if (object == (T_object *)0x0) {
    if (location != 0) {
      leave_building((T_object *)location);
    }
  }
  else if ('\0' < (char)object->field_0xa6) {
    if (location == 0) {
      n = 0;
      slot = (short *)&object->field_0x86;
      do {
        if (*slot != 0) break;
        slot = slot + 1;
        n = n + 1;
      } while (n < 6);
    }
    else {
      n = 0;
      slot = (short *)&object->field_0x86;
      do {
        if ((int)*slot == (uint)*(ushort *)(location + 0x24)) break;
        slot = slot + 1;
        n = n + 1;
      } while (n < 6);
    }
    puVar7 = (ushort *)&object->field_0x86;
    if (n < 6) {
      person = (T_person *)object_by_id[*(short *)(&object->field_0x86 + n * 2)];
      object->field_0xa6 = object->field_0xa6 + -1;
      *(short *)(&object->field_0x86 + n * 2) = 0;
      *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xfffb;
      set_person_occupancy(person,'\x01');
      if (object->model == 4) {
        game_state.tower_coverage_dirty =
             game_state.tower_coverage_dirty | '\x01' << (object->tribe & 0x1fU);
      }
      if ((unit_type_array_building[object->model].flags & 1) != 0) {
        object->flags3 = object->flags3 & 0xffffefff;
        *(undefined2 *)&object->field_0x9a = 0;
        n = training_occupant_weight((T_building *)object);
        if (n == 0) {
          n = 0;
          *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xff7f;
          if (unit_type_array_building[object->model].slots != 0) {
            do {
              trainee = (T_object *)0x0;
              if (((*puVar7 != 0) && (found = object_by_id[*puVar7], (found->flags2 & 1) == 0)) &&
                 (found->class != 0)) {
                trainee = found;
              }
              if ((trainee != (T_object *)0x0) && (trainee->tribe == object->tribe)) {
                *(ushort *)&trainee->field_0x76 = *(ushort *)&trainee->field_0x76 & 0xfffb;
              }
              puVar7 = puVar7 + 1;
              n = n + 1;
            } while (n < (int)(uint)unit_type_array_building[object->model].slots);
          }
        }
        else {
          object->field_0x9c = object->field_0x9c | 0x80;
          reprice_training((T_building *)object);
          i = 0;
          if (unit_type_array_building[object->model].slots != 0) {
            do {
              trainee = live_object(*puVar7);
              if ((trainee != (T_object *)0x0) && (trainee->tribe == object->tribe)) {
                trainee->field_0x76 = trainee->field_0x76 | 4;
              }
              puVar7 = puVar7 + 1;
              i = i + 1;
            } while (i < (int)(uint)unit_type_array_building[object->model].slots);
          }
        }
      }
      update_occupancy_smoke((T_building *)object);
      if (object->class == 9) {
        building_plan_outside_point(object,(short *)&door);
      }
      else {
        building_outside_point((T_building *)object,(short *)&door);
      }
      spot.x = (ushort)door;
      spot.y = PART(door,2,2);
      spot.height = 0;
      move_by_angle(&spot,object->angle + 0x200 & 0x7ff,0x200);
      door = CONCAT22(spot.y,spot.x);
      person->anchor_x = spot.x;
      person->anchor_y = spot.y;
      person->anchor_x = (spot.x & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      dx = (uint)(ushort)(spot.x - person->x);
      dy = (uint)(ushort)(spot.y - person->y);
      if (0x7fff < dx) {
        dx = dx - 0x10000;
      }
      if (0x7fff < dy) {
        dy = dy - 0x10000;
      }
      bearing = calc_angle(dx,-dy);
      bearing = bearing & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = bearing;
      }
      person->heading = bearing;
      if ((person->flags2 & 0x8000) != 0) {
        bearing = bearing + 0x400 & 0x7ff;
      }
      person->angle = bearing;
      person->flags2 = person->flags2 | 0x10;
      object->field_0xab = 0xc;
      *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xfbff;
      if ((unit_type_array_building[object->model].flags & 0x20) != 0) {
        *(uint *)&object->field_0x7e = game_state.turn;
        return (T_object *)person;
      }
    }
  }
  return (T_object *)person;
}
