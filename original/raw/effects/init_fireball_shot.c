#include "../original.h"

// 004bb350
/* Set up a Blast shot or Firestorm fireball with its trail */

void init_fireball_shot(T_object *object)

{
  ushort *obj;
  ushort uVar1;
  byte bStack_1;

  insert_object_in_cell(object,&object->x);
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 4;
    init_object_state(object);
  }
  obj = &object->sprite;
  set_object_model(obj,0x28,0x460);
  object->speed = 1000;
  object->render_flags = object->render_flags & 0xbfff;
  *(undefined2 *)&object->field_0x6a = 4;
  *obj = *obj + 3;
  object->flags4 = object->flags4 | 0x400000;
  *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object->x;
  *(short *)&object->field_0x7a = object->height;
  *(undefined2 *)&object->field_0x6c = 0x50;
  uVar1 = game_state.tribes[object->tribe].cast_cell;
  bStack_1 = (byte)(uVar1 >> 8) & 0xfe;
  *(undefined2 *)&object->field_0x74 = 0xa80;
  *(ushort *)&object->field_0x70 = ((uVar1 & 0xfe) + 1) * 0x100;
  *(ushort *)&object->field_0x72 = (bStack_1 + 1) * 0x100;
  move_object(object,(T_position *)&object->field_0x70);
  object->field_0x6e = object->field_0x6e | 1;
  return;
}
