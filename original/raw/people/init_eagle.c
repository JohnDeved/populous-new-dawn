#include "../original.h"

// 00447fd0
/* Set up an eagle: 100 units above ground, random speed, cruising state, its model */

void init_eagle(T_object *object)

{
  byte bVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  int iVar4;
  uint uVar5;

  object->tribe = -1;
  object->physics = 6;
  iVar4 = calc_point_height(object->x,object->y);
  *(undefined2 *)&object->field_0x93 = 100;
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar4;
  object->height = object->height + 100;
  uVar2 = object->x;
  uVar3 = object->y;
  object->turn_to_x = uVar2;
  object->turn_to_y = uVar3;
  object->waypoint_x = uVar2;
  object->waypoint_y = uVar3;
  object->goal_x = uVar2;
  object->goal_y = uVar3;
  uVar5 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar5 >> 0xd | uVar5 * 0x80000;
  object->speed = (short)((ulonglong)game_state.random % 0x28) + 0x28;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x13;
    init_object_state(object);
  }
  insert_object_in_cell(object,&object->x);
  set_object_model(&object->sprite,4,0);
  bVar1 = objs0_mem->morph_index;
  object->flags3 = object->flags3 | 0x100000;
  object->morph = bVar1;
  return;
}
