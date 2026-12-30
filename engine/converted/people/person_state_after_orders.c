#include "../original.h"

// 004e32a0
/* State after the last order: the type's idle state, or celebration once the game is decided. */

byte person_state_after_orders(T_person *person)

{
  bool bVar1;
  int iVar2;

  bVar1 = false;
  if ((((byte)session_flags & 8) == 0) && ((PART(session_flags,3,1) & 6) != 0)) {
    if ((PART(session_flags,3,1) & 4) == 0) {
      if (person->tribe != player_tribe) goto LAB_004e32db;
    }
    else {
      iVar2 = count_living_tribes();
      if (1 < iVar2) goto LAB_004e32db;
    }
    bVar1 = true;
  }
LAB_004e32db:
  if (!bVar1) {
    return person_types[person->model].idle_state;
  }
  return 0x29;
}
