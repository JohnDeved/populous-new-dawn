#include "../original.h"

// 00433490
/* Set the rest anchor to the cell of an order's target or of the person */

void anchor_person_order(T_person *person,T_order *order)

{
  undefined1 uVar2;
  uint uVar1;
  undefined1 uVar3;
  undefined2 local_a;
  struct __attribute__((packed)) { undefined4 local_8; undefined4 local_4; } frame_8;

  PART(frame_8.local_8,0,2) = person->x;
  PART(frame_8.local_8,2,2) = person->y;
  uVar2 = (undefined1)((ushort)(undefined2)frame_8.local_8 >> 8);
  uVar3 = (undefined1)((ushort)PART(frame_8.local_8,2,2) >> 8);
  frame_8.local_4 = frame_8.local_8;
  if (order == (T_order *)0x0) {
    local_a = CONCAT11(uVar3,uVar2);
    uVar1 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar1 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar1 * 2] & 0x3ff],
                 (short *)&frame_8.local_4);
    }
    person->anchor_x = (undefined2)frame_8.local_4;
    person->anchor_y = PART(frame_8.local_4,2,2);
    person->anchor_x = ((ushort)frame_8.local_4 & 0xfe00) + 0x100;
    person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
  }
  else if ((order_types[order->command].flags & 0x100) == 0) {
    if ((order_types[order->command].flags & 0x20) != 0) {
      order_target_position(order,&frame_8.local_8);
      frame_8.local_4 = frame_8.local_8;
      local_a = CONCAT11((char)((uint)frame_8.local_8 >> 0x18),(char)((uint)frame_8.local_8 >> 8));
      uVar1 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar1 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar1 * 2] & 0x3ff],
                   (short *)&frame_8.local_4);
      }
      person->anchor_x = (undefined2)frame_8.local_4;
      person->anchor_y = PART(frame_8.local_4,2,2);
      person->anchor_x = ((ushort)frame_8.local_4 & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      return;
    }
    local_a = CONCAT11(uVar3,uVar2);
    uVar1 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar1 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar1 * 2] & 0x3ff],
                 (short *)&frame_8.local_4);
    }
    person->anchor_x = (undefined2)frame_8.local_4;
    person->anchor_y = PART(frame_8.local_4,2,2);
    person->anchor_x = ((ushort)frame_8.local_4 & 0xfe00) + 0x100;
    person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
    return;
  }
  return;
}
