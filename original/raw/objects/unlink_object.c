#include "../original.h"

// 00401ba0
/* Move an object from the active list to the dying list */

void unlink_object(T_object *object)

{
  T_object **ppoVar1;

  ppoVar1 = &object->next;
  if (object->previous == (T_object *)0x0) {
    objects_active = *ppoVar1;
  }
  else {
    object->previous->next = *ppoVar1;
  }
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object->previous;
  }
  object->previous = (T_object *)0x0;
  *ppoVar1 = objects_dying;
  objects_dying = object;
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object;
  }
  return;
}
