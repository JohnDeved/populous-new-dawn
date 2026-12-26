#include "../original.h"

// 004ef140
/* Sink by a step. 0 still sinking, 1 ground found, 2 dead depth reached */

undefined1 sink_step(T_object *object,short param_2,int param_3)

{
  char cVar1;
  short sVar2;
  undefined1 uVar3;

  uVar3 = 0;
  cVar1 = terrain_supports_person(&object->x);
  if (cVar1 == '\0') {
    sVar2 = object->height + param_2;
    object->height = sVar2;
    if (sVar2 <= param_3) {
      return 2;
    }
  }
  else {
    uVar3 = 1;
  }
  return uVar3;
}
