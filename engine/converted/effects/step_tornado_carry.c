#include "../original.h"

// 004a8220
/* Move a loose object up inside a Tornado, then throw it out; returns 1 while carried. */

byte step_tornado_carry(T_object *object,ushort tornado)

{
  byte bVar1;
  T_object *poVar2;
  uint uVar3;
  uint uVar4;
  T_object *object_00;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  object_00 = (T_object *)0x0;
  if (((tornado != 0) && (poVar2 = object_by_id[tornado], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    object_00 = poVar2;
  }
  bVar1 = object->substate;
  if (bVar1 == 0x13) {
    if (object_00 != (T_object *)0x0) goto LAB_004a82e0;
  }
  else if (object_00 != (T_object *)0x0) {
    if (bVar1 < 0x13) {
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      object->flags2 = object->flags2 | 0x4000;
      frame_8.local_8.height = object->height;
      place_in_tornado(object_00,(short *)&frame_8.local_8,(uint)bVar1);
      object->substate = object->substate + 1;
      move_object(object,&frame_8.local_8);
    }
    return 1;
  }
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  object->substate = (byte)uVar3 & 7;
LAB_004a82e0:
  uVar3 = object->flags2;
  object->flags2 = uVar3 | 0x2000;
  object->flags2 = uVar3 | 0x82000;
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar4 >> 0xd;
  game_state.random = uVar3 | uVar4 * 0x80000;
  object->push_x = 0;
  object->push_y = 0;
  ground_velocity(&object->push_x,(T_position *)&object->x,0xc0,uVar3 & 0x7ff);
  object->flags2 = object->flags2 & 0xffffbfff;
  object->push_height = 0xe6;
  object->substate = object->substate + 1;
  return 0;
}
