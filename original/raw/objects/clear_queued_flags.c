#include "../original.h"

// 004eca90
/* Clear render_flags bit 0 (queued in this frame) of all objects before drawing */

void clear_queued_flags(void)

{
  T_object *poVar1;
  T_object *poVar2;

  for (poVar1 = objects_active; poVar2 = secondary_objects_active, poVar1 != (T_object *)0x0;
      poVar1 = poVar1->next) {
    poVar1->render_flags = poVar1->render_flags & 0xfffe;
  }
  for (; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    poVar2->render_flags = poVar2->render_flags & 0xfffe;
  }
  return;
}
