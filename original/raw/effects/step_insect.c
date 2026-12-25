#include "../original.h"

// 00510cb0
/* Carry an insect inside a tornado */

void step_insect(T_object *object)

{
  byte bVar1;
  T_object *poVar2;
  T_object *object_00;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar1 = object->substate;
  if (3 < bVar1) {
    object_00 = (T_object *)0x0;
    if (((*(ushort *)&object->field_0x74 != 0) &&
        (poVar2 = object_by_id[*(ushort *)&object->field_0x74], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      object_00 = poVar2;
    }
    if ((bVar1 != 0x17) && (object_00 != (T_object *)0x0)) {
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      frame_8.local_8.height = object->height;
      place_in_tornado(object_00,(short *)&frame_8.local_8,bVar1 - 3);
      object->substate = object->substate + 1;
      move_object(object,&frame_8.local_8);
      return;
    }
    object->substate = 0;
  }
  return;
}
