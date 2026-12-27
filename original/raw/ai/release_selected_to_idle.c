#include "../original.h"

// 004f65e0
/* Put all selected people (state 14) back to idle where they stand */

void release_selected_to_idle(T_tribe *tribe)

{
  T_person *person;
  uint uVar1;
  byte bVar2;
  undefined2 local_6;
  undefined4 local_4;

  person = tribe->people;
  do {
    if (person == (T_person *)0x0) {
      return;
    }
    if (person->state == 0xe) {
      clear_person_orders(person);
      cancel_obstacle_steering((T_object *)person);
      if ((person->flags2 & 0x100000) == 0) {
        person->previous_state = person->state;
        if ((game_state.game_flags & 2) == 0) {
          bVar2 = person->model;
LAB_004f6654:
          bVar2 = person_types[bVar2].default_state;
        }
        else {
          bVar2 = person->model;
          if (bVar2 != 7) goto LAB_004f6654;
          bVar2 = 0x27;
        }
        empty_unit_function(person);
        person->state = bVar2;
        init_object_state((T_object *)person);
      }
      PART(local_4,0,2) = person->x;
      PART(local_4,2,2) = person->y;
      local_6 = CONCAT11((char)((ushort)PART(local_4,2,2) >> 8),(char)((ushort)(undefined2)local_4 >> 8)
                        );
      uVar1 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar1 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar1 * 2] & 0x3ff],
                   (short *)&local_4);
      }
      person->anchor_x = (undefined2)local_4;
      person->anchor_y = PART(local_4,2,2);
      person->anchor_x = ((ushort)local_4 & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
    }
    person = (T_person *)person->next_in_list;
  } while( true );
}
