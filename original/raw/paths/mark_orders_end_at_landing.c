#include "../original.h"

// 004ea300
/* A passenger forgets his orders on landing if the vehicle cannot board now or his route starts
   outside it */

void mark_orders_end_at_landing(T_person *person)

{
  short sVar1;
  byte bVar2;
  bool bVar3;
  bool bVar4;
  char cVar5;

  if ((person->flags4 & 0x200) == 0) {
    return;
  }
  bVar3 = true;
  if ((person->vehicle == 0) || (bVar4 = true, (person->flags4 & 0x2000000) != 0)) {
    bVar4 = false;
  }
  if (((bVar4) && ((person->flags2 & 0x80000) == 0)) && (person->route != 0)) {
    cVar5 = vehicle_boardable(object_by_id[person->vehicle]);
    if (cVar5 == '\0') goto LAB_004ea38a;
    sVar1 = person->route;
    if (game_state.routes[sVar1].point_count == 0) {
      bVar2 = game_state.routes[sVar1].from_in_vehicle;
    }
    else {
      bVar2 = game_state.routes[sVar1].points[0].in_vehicle;
    }
    if (bVar2 == 0) goto LAB_004ea38a;
  }
  bVar3 = false;
LAB_004ea38a:
  if (!bVar3) {
    person->flags2 = person->flags2 & 0xf7ffffff;
    return;
  }
  person->flags2 = person->flags2 | 0x8000000;
  return;
}
