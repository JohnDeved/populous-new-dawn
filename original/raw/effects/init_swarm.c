#include "../original.h"

// 00510020
/* Set up a swarm: 200 turns, 60 insects, random direction */

void init_swarm(T_object *object)

{
  uint uVar1;
  int iVar2;
  uint uVar3;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x16;
    init_object_state(object);
  }
  object->field_0x72 = 0x3c;
  *(undefined2 *)&object->field_0x6c = 200;
  *(undefined2 *)&object->field_0x73 = 0;
  iVar2 = calc_point_height(object->x,object->y);
  object->speed = 0x50;
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar2;
  object->height = object->height + 200;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar3 >> 0xd;
  game_state.random = uVar1 | uVar3 * 0x80000;
  object->turn_to_x = (ushort)uVar1 & 0x7ff;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar3 >> 0xd;
  game_state.random = uVar1 | uVar3 * 0x80000;
  *(ushort *)&object->field_0x70 = (ushort)uVar1 & 0x1f;
  object->substate = 0;
  *(undefined4 *)&object->field_0x75 = *(undefined4 *)&object->x;
  *(undefined4 *)&object->field_0x79 = 0;
  *(undefined4 *)&object->field_0x7d = 0;
  *(undefined4 *)&object->field_0x81 = 0;
  *(undefined4 *)&object->field_0x85 = 0;
  *(undefined4 *)&object->field_0x89 = 0;
  object->flags2 = object->flags2 | 0x80;
  return;
}
