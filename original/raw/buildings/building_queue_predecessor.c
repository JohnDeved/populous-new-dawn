#include "../original.h"

// 00409bd0
/* Find the person directly ahead of a person in a building's queue. */

T_person * building_queue_predecessor(T_person *person,T_building *building)

{
  T_person *ppVar1;
  T_person *ppVar2;
  T_person *ppVar3;

  ppVar2 = (T_person *)0x0;
  ppVar3 = (T_person *)0x0;
  if (((building->queue_head != 0) &&
      (ppVar1 = (T_person *)object_by_id[building->queue_head], (ppVar1->flags2 & 1) == 0)) &&
     (ppVar1->class != 0)) {
    ppVar3 = ppVar1;
  }
  while ((ppVar1 = ppVar3, ppVar1 != (T_person *)0x0 && (ppVar1 != person))) {
    ppVar3 = (T_person *)0x0;
    ppVar2 = ppVar1;
    if ((ppVar1->reservation_next != 0) &&
       ((ppVar1 = (T_person *)object_by_id[ppVar1->reservation_next], (ppVar1->flags2 & 1) == 0 &&
        (ppVar1->class != 0)))) {
      ppVar3 = ppVar1;
    }
  }
  return ppVar2;
}
