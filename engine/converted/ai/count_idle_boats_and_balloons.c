#include "../original.h"

// 004f7870
/* Count balloons and boats whose own driver is idle */

void count_idle_boats_and_balloons(T_tribe *tribe,int *balloons,int *boats)

{
  T_object *poVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  T_object *poVar5;

  iVar3 = 0;
  iVar4 = 0;
  for (poVar2 = objects_active; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    if ((poVar2->class == 4) && (poVar2->field_0x9e != '\0')) {
      poVar5 = (T_object *)0x0;
      if ((*(ushort *)&poVar2->field_0x7a != 0) &&
         ((poVar1 = object_by_id[*(ushort *)&poVar2->field_0x7a], (poVar1->flags2 & 1) == 0 &&
          (poVar1->class != 0)))) {
        poVar5 = poVar1;
      }
      if (((poVar5 != (T_object *)0x0) && (tribe->index == poVar5->tribe)) &&
         ((person_state_types[poVar5->state].flags & 8) != 0)) {
        switch(poVar2->model) {
        case 1:
        case 2:
          iVar3 = iVar3 + 1;
          break;
        case 3:
        case 4:
          iVar4 = iVar4 + 1;
        }
      }
    }
  }
  *balloons = iVar4;
  *boats = iVar3;
  return;
}
