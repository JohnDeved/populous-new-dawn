#include "../original.h"

// 004ec3b0
/* Count down the landing cells that vehicles reserved */

void step_landing_reservations(void)

{
  int iVar1;
  int iVar2;
  int iVar3;
  char cVar4;

  if (game_state.landing_reservation_count != 0) {
    iVar3 = 0;
    iVar2 = 0x969d92;
    iVar1 = (int)(short)game_state.landing_reservation_count;
    if (0 < iVar1) {
      do {
        if (*(char *)(iVar2 + 2) != '\0') {
          iVar3 = iVar3 + 1;
          cVar4 = *(char *)(iVar2 + 2) + -1;
          *(char *)(iVar2 + 2) = cVar4;
          if (cVar4 == '\0') {
            game_state.landing_reservation_count = game_state.landing_reservation_count - 1;
          }
        }
        iVar2 = iVar2 + 3;
      } while (iVar3 < iVar1);
    }
  }
  return;
}
