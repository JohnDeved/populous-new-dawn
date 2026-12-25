#include "../original.h"

// 004d9080
/* State 31: run around burning, lose 1/32 of the type life each turn. Deadly within 35 turns except
   under Bloodlust */

byte step_burning_panic(T_person *person)

{
  byte bVar1;
  uint in_EAX;
  uint uVar2;
  undefined3 uVar4;
  undefined4 uVar3;
  short sVar5;
  byte bVar6;
  undefined2 local_a;
  struct __attribute__((packed)) { undefined4 local_8; uint local_4; } frame_8;

  bVar6 = 0;
  if ((person->counter & 7) == 0) {
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
    frame_8.local_4 = game_state.random;
    release_route((T_object *)person);
    uVar2 = person->flags2;
    person->flags2 = uVar2 | 0x80;
    person->flags2 = uVar2 | 0x1080;
    in_EAX = frame_8.local_4 & 0xffff07ff;
    person->turn_x = (ushort)in_EAX;
  }
  person->burn_trail = 4;
  if ((person->flags4 & 0x10) == 0) {
    in_EAX = play_sound(person,0x51,0);
  }
  bVar1 = person->model;
  uVar4 = (undefined3)(in_EAX >> 8);
  uVar2 = person_types[bVar1].life >> 5;
  if ((PART(level_flags_2,3,1) & 4) == 0) {
    if ((person->flags3 & 0x80000) != 0) {
      uVar2 = (int)uVar2 >> ((byte)bloodlust_protection_shift & 0x1f);
    }
    person->life = person->life - (short)uVar2;
  }
  sVar5 = person->timer + -1;
  person->timer = sVar5;
  if (sVar5 < 0) {
    if ((((byte)game_state.game_flags & 2) == 0) || (bVar1 != 7)) {
      bVar6 = person_types[bVar1].default_state;
    }
    else {
      bVar6 = 0x27;
    }
    PART(frame_8.local_8,0,2) = person->x;
    PART(frame_8.local_8,2,2) = person->y;
    local_a = CONCAT11((char)((ushort)PART(frame_8.local_8,2,2) >> 8),(char)((ushort)(undefined2)frame_8.local_8 >> 8));
    uVar2 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff],
                 (short *)&frame_8.local_8);
    }
    person->anchor_x = (undefined2)frame_8.local_8;
    person->anchor_y = PART(frame_8.local_8,2,2);
    uVar3 = center_in_cell(&person->anchor_x);
    uVar4 = (undefined3)((uint)uVar3 >> 8);
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
  }
  return CONCAT31(uVar4,bVar6);
}
