#include "../original.h"

// 004c1b80
/* WARNING: Removing unreachable block (ram,0x004c1c41) */
/* WARNING: Removing unreachable block (ram,0x004c1c4b) */
/* Turn the Shaman to the target and start casting */

void face_person_casting(T_object *object)

{
  sbyte sVar1;
  byte bVar2;
  T_person *object_00;
  ushort uVar4;
  undefined4 uVar5;
  uint uVar6;
  uint uVar7;
  short sVar3;

  sVar1 = object->tribe;
  bVar2 = object->model;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = bVar2;
    init_object_state(object);
  }
  PART(uVar5,0,2) = object->x;
  PART(uVar5,2,2) = object->y;
  *(undefined4 *)&object->field_0x6c = uVar5;
  *(short *)&object->field_0x70 = object->height;
  object_00 = game_state.tribes[sVar1].shaman;
  if (object_00 == (T_person *)0x0) {
    if ((game_state.tribes[sVar1].flags & 0x80000) == 0) {
      object->substate = 4;
      object->flags2 = object->flags2 | 0x40000000;
      return;
    }
    if (object->tribe == player_tribe) {
      sVar3 = object->model + 0x74;
    }
    else {
      sVar3 = object->model + 0x8a;
    }
    uVar5 = CONCAT22(PART(uVar5,2,2),sVar3);
    play_sound(0,uVar5,1);
    object->substate = 0;
    object->flags2 = object->flags2 | 0x40000000;
    return;
  }
  if (object->tribe == player_tribe) {
    sVar3 = object->model + 0x74;
  }
  else {
    sVar3 = object->model + 0x8a;
  }
  uVar5 = CONCAT22(PART(uVar5,2,2),sVar3);
  play_sound(object_00,uVar5,0);
  if ((object_00->flags2 & 0x100000) == 0) {
    object_00->previous_state = object_00->state;
    empty_unit_function(object_00);
    object_00->state = 0x16;
    init_object_state((T_object *)object_00);
  }
  uVar7 = (uint)(ushort)(object->x - object_00->x);
  uVar6 = (uint)(ushort)(object->y - object_00->y);
  if (0x7fff < uVar7) {
    uVar7 = uVar7 - 0x10000;
  }
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  uVar4 = calc_angle(uVar7,-uVar6);
  uVar4 = uVar4 & 0x7ff;
  if ((object_00->flags2 & 0x80) != 0) {
    object_00->turn_to_x = uVar4;
  }
  object_00->heading = uVar4;
  if ((object_00->flags2 & 0x8000) != 0) {
    uVar4 = uVar4 + 0x400 & 0x7ff;
  }
  object_00->angle = uVar4;
  object->field_0xa8 = 1;
  if (object->field_0x7d != '&') {
    object->field_0xa8 = 0;
  }
  object->substate = 3;
  object->flags2 = object->flags2 | 0x40000000;
  return;
}
