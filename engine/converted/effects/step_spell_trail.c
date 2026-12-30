#include "../original.h"

// 0050bd70
/* Move a trail; when its time ends, switch to the second picture */

void step_spell_trail(T_object *object)

{
  short sVar1;

  move_effect(object);
  if ((-1 < *(short *)&object->field_0x6c) &&
     (sVar1 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar1, sVar1 < 1))
  {
    if (-0x10 < (char)object->palette) {
      start_second_trail_phase(object,4,0x1d,object->sprite + 4);
      return;
    }
    start_second_trail_phase(object,4,1,object->sprite + 4);
  }
  return;
}
