#include "../original.h"

// 004bae30
/* Visit of a shot: copy the position of a followed object to the target, then fly by model */

void step_shot(T_object *object)

{
  T_object *poVar1;
  T_object *poVar2;

  if ((object->field_0x6e & 4) != 0) {
    poVar2 = (T_object *)0x0;
    if (((*(ushort *)&object->field_0x98 != 0) &&
        (poVar1 = object_by_id[*(ushort *)&object->field_0x98], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar2 = poVar1;
    }
    if (poVar2 == (T_object *)0x0) {
      *(undefined2 *)&object->field_0x98 = 0;
    }
    else {
      *(undefined4 *)&object->field_0x76 = *(undefined4 *)&poVar2->x;
      *(short *)&object->field_0x7a = poVar2->height;
    }
  }
  switch(object->state) {
  case 1:
    step_spell_shot(object);
    return;
  case 2:
    step_spell_shot(object);
    return;
  case 3:
    step_tailed_shot(object);
    return;
  case 4:
    step_fireball_shot(object);
    return;
  case 5:
    step_lightning_shot(object);
    return;
  case 7:
    step_volcano_rock(object);
  }
  return;
}
