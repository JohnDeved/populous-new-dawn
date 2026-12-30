#include "../original.h"

// 0050ea60
/* Hypnotise the nearest enemies on the 5th turn; disappear on the 16th */

void step_hypnotise(T_object *object)

{
  short sVar1;

  sVar1 = *(short *)&object->field_0x6c + 1;
  *(short *)&object->field_0x6c = sVar1;
  if (sVar1 == 5) {
    affect_nearest_targets
              (object->tribe,&object->x,hypnotise_people,3,hypnotise_applies,apply_hypnotise);
  }
  if (*(short *)&object->field_0x6c == 0x10) {
    remove_object(object);
  }
  return;
}
