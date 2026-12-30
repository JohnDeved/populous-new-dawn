#include "../original.h"

// 004f6840
/* Take the lock if possible, put selected people back to idle, release the lock */

void end_selection(T_tribe *tribe,int param_2)

{
  T_person *person;
  int iVar1;
  uint uVar2;
  byte bVar3;
  bool bVar4;
  undefined2 local_6;
  undefined4 local_4;

  if ((tribe->computer_flags & 2) == 0) {
    if (*(char *)(param_2 + 0x4f) == '\x14') {
      tribe->computer_flags = tribe->computer_flags | 2;
    }
    else {
      iVar1 = attack_needs_selection(tribe,param_2);
      bVar4 = false;
      if (iVar1 != 0) goto LAB_004f68c0;
      tribe->computer_flags = tribe->computer_flags | 2;
    }
    tribe->selection_owner = (byte)(((param_2 - (int)tribe) + -0x36) / 0x52);
    bVar4 = true;
  }
  else {
    bVar4 = ((param_2 - (int)tribe) + -0x36) / 0x52 == (uint)tribe->selection_owner;
  }
LAB_004f68c0:
  if (bVar4) {
    for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
      if (person->state == 0xe) {
        clear_person_orders(person);
        cancel_obstacle_steering((T_object *)person);
        if ((person->flags2 & 0x100000) == 0) {
          person->previous_state = person->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar3 = person->model;
LAB_004f6929:
            bVar3 = person_types[bVar3].default_state;
          }
          else {
            bVar3 = person->model;
            if (bVar3 != 7) goto LAB_004f6929;
            bVar3 = 0x27;
          }
          empty_unit_function(person);
          person->state = bVar3;
          init_object_state((T_object *)person);
        }
        PART(local_4,0,2) = person->x;
        PART(local_4,2,2) = person->y;
        local_6 = CONCAT11((char)((ushort)PART(local_4,2,2) >> 8),
                           (char)((ushort)(undefined2)local_4 >> 8));
        uVar2 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff],
                     (short *)&local_4);
        }
        person->anchor_x = (undefined2)local_4;
        person->anchor_y = PART(local_4,2,2);
        center_in_cell(&person->anchor_x);
        person->resting_slot = person->resting_slot & 0xf0;
        person->resting_slot = 0;
      }
    }
    if (((param_2 - (int)tribe) + -0x36) / 0x52 == (uint)tribe->selection_owner) {
      tribe->computer_flags = tribe->computer_flags & 0xfffffffd;
      tribe->selection_owner = 10;
    }
  }
  return;
}
