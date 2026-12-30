#include "../original.h"

// 0050d890
/* Test whether Invisibility applies to a person */

undefined1 invisibility_applies(char param_1,T_object *object)

{
  undefined1 uVar1;

  uVar1 = 0;
  if ((((object->class == 1) && (object->tribe == param_1)) && (object->model != 7)) &&
     ((object->flags4 & 0x1000) == 0)) {
    uVar1 = 1;
  }
  return uVar1;
}
