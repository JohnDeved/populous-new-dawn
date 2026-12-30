#include "../original.h"

// 00512240
/* Create the falling beam, wait until it is gone, then create the Angel */

void step_angel_spell(T_object *object)

{
  short sVar1;
  T_object *poVar2;
  T_object *poVar3;

  sVar1 = *(short *)&object->field_0x6c;
  *(short *)&object->field_0x6c = sVar1 + 1;
  if (sVar1 == 0) {
    poVar3 = create_object(7,0x48,object->tribe,(T_position *)&object->x);
    if (poVar3 != (T_object *)0x0) {
      play_sound(poVar3,0xd9,0);
      *(ushort *)&object->field_0x6e = poVar3->id;
      return;
    }
  }
  else {
    poVar3 = (T_object *)0x0;
    if (((*(ushort *)&object->field_0x6e != 0) &&
        (poVar2 = object_by_id[*(ushort *)&object->field_0x6e], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar3 = poVar2;
    }
    if (poVar3 == (T_object *)0x0) {
      create_object(1,8,object->tribe,(T_position *)&object->x);
      remove_object(object);
    }
  }
  return;
}
