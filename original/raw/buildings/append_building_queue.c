#include "waiting.h"

// 00409b10
/* Put a person at the end of a building's queue; returns his place. */

void append_building_queue(T_person *person,T_building *building)

{
  T_object *poVar1;
  int iVar2;
  T_object *poVar3;

  if (building->queue_head == 0) {
    iVar2 = 0;
    building->queue_head = person->id;
  }
  else {
    poVar1 = object_by_id[building->queue_head];
    poVar3 = (T_object *)0x0;
    if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
      poVar3 = poVar1;
    }
    iVar2 = 1;
    while (poVar3 != (T_object *)0x0) {
      if (*(ushort *)&poVar3->field_0x85 == 0) {
        *(ushort *)&poVar3->field_0x85 = person->id;
        break;
      }
      if (next_waiting(poVar3) == 0) {
        /* He does not belong here, see waiting.h. Behind the last one who does is the place */
        prune_building_queue(building);
        append_building_queue(person,building);
        return;
      }
      poVar1 = object_by_id[next_waiting(poVar3)];
      poVar3 = (T_object *)0x0;
      if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
        poVar3 = poVar1;
      }
      iVar2 = iVar2 + 1;
    }
  }
  person->flags3 = person->flags3 | 0x20;
  person->reservation_next = 0;
  return;
}
