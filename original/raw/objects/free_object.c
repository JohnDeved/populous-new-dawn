#include "../original.h"

// 00401b40
/* Move a dying object to the front of the free list of its bank */

void free_object(T_object *object)

{
  T_object **ppoVar1;

  ppoVar1 = &object->next;
  if (object->previous == (T_object *)0x0) {
    objects_dying = *ppoVar1;
  }
  else {
    object->previous->next = *ppoVar1;
  }
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object->previous;
  }
  object->previous = (T_object *)0x0;
  if (object->id < 0x280) {
    *ppoVar1 = free_objects_low;
    free_objects_low = object;
  }
  else {
    *ppoVar1 = free_objects_high;
    free_objects_high = object;
  }
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object;
  }
  return;
}
