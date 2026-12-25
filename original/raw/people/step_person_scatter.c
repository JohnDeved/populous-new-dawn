#include "../original.h"

// 004e2fe0
/* State 43: run in a random direction for 12 turns or until an obstacle. */

byte step_person_scatter(T_person *person)

{
  short sVar1;
  undefined4 in_EAX;
  undefined2 uVar4;
  uint uVar2;
  uint uVar3;
  undefined2 extraout_var;
  byte bVar5;
  undefined2 local_e;
  struct __attribute__((packed)) { undefined4 local_c; uint local_8; uint local_4; } frame_c;

  bVar5 = 0;
  uVar4 = (undefined2)((uint)in_EAX >> 0x10);
  if (person->substate == 0) {
    person->substate = 1;
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    frame_c.local_4 = uVar2 >> 0xd | uVar2 * 0x80000;
    game_state.random = frame_c.local_4;
    person->flags2 = person->flags2 | 0x200000;
    person->timer = 0xc;
    release_route((T_object *)person);
    uVar2 = person->flags2;
    person->flags2 = uVar2 | 0x80;
    person->flags2 = uVar2 | 0x1080;
    person->turn_x = (ushort)frame_c.local_4 & 0x7ff;
    uVar2 = (int)movement_types[person->physics].speed >> 2;
    if (uVar2 == 0) {
      uVar2 = 1;
    }
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    frame_c.local_8 = uVar3 >> 0xd | uVar3 * 0x80000;
    sVar1 = (short)((int)movement_types[person->physics].speed + frame_c.local_8 % uVar2);
    game_state.random = frame_c.local_8;
    person->speed = sVar1;
    if ((person->flags3 & 0x80000) != 0) {
      person->speed = sVar1 * 2;
    }
    set_person_animation(person,person_animation_rows[person->model + 0xe1]);
    uVar4 = extraout_var;
  }
  sVar1 = person->timer + -1;
  uVar2 = CONCAT22(uVar4,sVar1);
  person->timer = sVar1;
  if ((sVar1 < 1) || ((person->flags2 & 0x800) != 0)) {
    if (person->order_state == 0) {
      PART(frame_c.local_c,0,2) = person->x;
      PART(frame_c.local_c,2,2) = person->y;
      local_e = CONCAT11((char)((ushort)PART(frame_c.local_c,2,2) >> 8),(char)((ushort)(undefined2)frame_c.local_c >> 8)
                        );
      uVar2 = (local_e & 0xfe) * 2 | local_e & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff],
                   (short *)&frame_c.local_c);
      }
      person->anchor_x = (undefined2)frame_c.local_c;
      person->anchor_y = PART(frame_c.local_c,2,2);
      uVar2 = center_in_cell(&person->anchor_x);
      person->resting_slot = person->resting_slot & 0xf0;
      uVar2 = uVar2 & 0xffffff00;
      person->resting_slot = 0;
    }
    if (((byte)game_state.game_flags & 2) != 0) {
      bVar5 = person->model;
      if (bVar5 == 7) {
        return CONCAT31((int3)(uVar2 >> 8),0x27);
      }
      return CONCAT31((int3)((uint)bVar5 * 5 >> 8),person_types[bVar5].default_state);
    }
    uVar2 = (uint)person->model;
    bVar5 = person_types[uVar2].default_state;
  }
  return CONCAT31((int3)(uVar2 >> 8),bVar5);
}
