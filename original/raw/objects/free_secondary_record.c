#include "../original.h"

// 004ed530
/* Move a short-lived record to its free list */

void free_secondary_record(T_object *param_1)

{
  T_object **ppoVar1;

  ppoVar1 = &param_1->next;
  if (param_1->previous == (T_object *)0x0) {
    secondary_objects_active = *ppoVar1;
  }
  else {
    param_1->previous->next = *ppoVar1;
  }
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = param_1->previous;
  }
  param_1->previous = (T_object *)0x0;
  *ppoVar1 = free_secondary_objects;
  free_secondary_objects = param_1;
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = param_1;
  }
  return;
}
