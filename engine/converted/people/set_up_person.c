#include "../original.h"

// 004d5920
/* Common setup of a new person: cell, random heading, life with a random part, default state */

void set_up_person(T_person *object)

{
  ushort *point;
  ushort uVar1;
  uint uVar2;
  uint uVar3;
  T_creation_args *pcVar4;
  byte bVar5;
  undefined2 local_a;

  insert_object_in_cell((T_object *)object,&object->x);
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar2 >> 0xd;
  game_state.random = uVar3 | uVar2 * 0x80000;
  release_route((T_object *)object);
  uVar2 = object->flags2;
  object->flags2 = uVar2 | 0x80;
  object->flags2 = uVar2 | 0x1080;
  object->turn_to_x = (ushort)uVar3 & 0x7ff;
  bVar5 = object->model;
  object->physics = person_types[bVar5].physics;
  uVar2 = person_types[bVar5].life;
  object->max_life = 0;
  if ((person_types[bVar5].flags & 8) != 0) {
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
    uVar2 = game_state.random % (uint)((int)(uVar2 + ((int)uVar2 >> 0x1f & 3U)) >> 2) +
            ((int)(uVar2 * 3 + ((int)(uVar2 * 3) >> 0x1f & 3U)) >> 2);
    if (level_number == 0xc) {
      uVar2 = uVar2 - 1;
    }
    object->max_life = (short)uVar2;
  }
  object->flags4 = object->flags4 | 0x800000;
  object->life = (short)uVar2;
  point = &object->anchor_x;
  uVar1 = object->y;
  object->anchor_x = object->x;
  object->anchor_y = uVar1;
  pcVar4 = (T_creation_args *)0x0;
  if ((object->flags2 & 0x400) != 0) {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar4 = creation_args_top;
  }
  if (pcVar4 != (T_creation_args *)0x0) {
    *point = (ushort)*(undefined4 *)pcVar4;
    object->anchor_y = (ushort)*(undefined4 *)&pcVar4->field_0x4;
    uVar1 = *(ushort *)&pcVar4->unit_ptr;
    object->angle = uVar1;
    object->heading = uVar1;
  }
  local_a = CONCAT11((char)(object->anchor_y >> 8),(char)(*point >> 8));
  uVar2 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff],
               (short *)point);
  }
  *point = (*point & 0xfe00) + 0x100;
  object->anchor_y = (object->anchor_y & 0xfe00) + 0x100;
  uVar1 = object->anchor_y;
  object->goal_x = object->anchor_x;
  object->goal_y = uVar1;
  cancel_obstacle_steering((T_object *)object);
  if ((object->flags2 & 0x100000) != 0) goto LAB_004d5b48;
  object->previous_state = object->state;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar5 = object->model;
LAB_004d5b2c:
    bVar5 = person_types[bVar5].default_state;
  }
  else {
    bVar5 = object->model;
    if (bVar5 != 7) goto LAB_004d5b2c;
    bVar5 = 0x27;
  }
  empty_unit_function(object);
  object->state = bVar5;
  init_object_state((T_object *)object);
LAB_004d5b48:
  if (object->tribe != -1) {
    object->damage_attacker = -1;
  }
  return;
}
