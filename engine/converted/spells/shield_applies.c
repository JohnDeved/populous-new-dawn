#include "../original.h"

// 005156b0
/* Test whether Shield applies to a person */

undefined1 shield_applies(char param_1,T_object *object)

{
  byte bVar1;
  undefined1 uVar2;

  uVar2 = 0;
  if (((((object->class == 1) && (object->tribe == param_1)) && (bVar1 = object->model, bVar1 != 8))
      && ((bVar1 != 7 && (bVar1 != 1)))) &&
     (((object->flags4 & 0x800) == 0 &&
      (((object->flags3 & 0x8000) == 0 && ((object->flags4 & 0x4000) == 0)))))) {
    uVar2 = 1;
  }
  return uVar2;
}
