#include "waiting.h"

// 00409c50
/* Person at a given place in a building's queue, or the last one for negative places. */

T_object * building_queue_person(T_building *building,int place)

{
  ushort next;
  T_object *poVar2;
  T_object *poVar3;
  T_object *poVar4;
  T_object *poVar5;
  int iVar6;

  poVar3 = (T_object *)0x0;
  poVar4 = poVar3;
  if (place < 0) {
    poVar5 = (T_object *)0x0;
    if (((building->queue_head != 0) &&
        (poVar2 = object_by_id[building->queue_head], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar5 = poVar2;
    }
    if (poVar5 != (T_object *)0x0) {
      while (poVar4 = poVar5, next = next_waiting(poVar4), next != 0) {
        poVar4 = object_by_id[next];
        poVar5 = (T_object *)0x0;
        if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
          poVar5 = poVar4;
        }
        if (poVar5 == (T_object *)0x0) {
          return poVar3;
        }
      }
    }
  }
  else {
    poVar5 = (T_object *)0x0;
    if (((building->queue_head != 0) &&
        (poVar2 = object_by_id[building->queue_head], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar5 = poVar2;
    }
    iVar6 = 0;
    if (poVar5 != (T_object *)0x0) {
      do {
        if (iVar6 == place) {
          return poVar5;
        }
        next = next_waiting(poVar5);
        poVar5 = (T_object *)0x0;
        if (((next != 0) &&
            (poVar4 = object_by_id[next], (poVar4->flags2 & 1) == 0)) &&
           (poVar4->class != 0)) {
          poVar5 = poVar4;
        }
        iVar6 = iVar6 + 1;
      } while (poVar5 != (T_object *)0x0);
      return poVar3;
    }
  }
  return poVar4;
}
