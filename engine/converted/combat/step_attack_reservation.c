#include "../original.h"

// 0051fed0
/* Count down the attackers reserved on a person or building and clear the mark */

void step_attack_reservation(T_object *object)

{
  uint uVar1;
  byte bVar2;

  uVar1 = object->flags4;
  if (((uVar1 & 0x100000) != 0) && (object->class != 10)) {
    if ((object->counter & 1) == 0) {
      if (object->reaction_timer == 0) {
        object->flags4 = uVar1 & 0xffefffff;
        object->flags4 = uVar1 & 0xffcfffff;
      }
      else {
        object->reaction_timer = object->reaction_timer - 1;
      }
    }
    if ((object->reaction_duration != 0) &&
       (bVar2 = object->reaction_duration - 1, object->reaction_duration = bVar2, bVar2 == 0)) {
      object->reaction_timer = 0;
      uVar1 = object->flags4;
      object->flags4 = uVar1 & 0xffdfffff;
      object->flags4 = uVar1 & 0xffcfffff;
    }
  }
  return;
}
