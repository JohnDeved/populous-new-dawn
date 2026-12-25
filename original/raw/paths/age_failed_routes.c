#include "../original.h"

// 004ec390
/* Count down how long each of 8 failed routes is remembered */

void age_failed_routes(void)

{
  int iVar1;
  T_failed_route *pfVar2;

  pfVar2 = game_state.failed_routes;
  iVar1 = 8;
  do {
    if (pfVar2->turns != 0) {
      pfVar2->turns = pfVar2->turns + -1;
    }
    pfVar2 = pfVar2 + 1;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  return;
}
