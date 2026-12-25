#include "../original.h"

// 004ec680
/* Forget the failed routes with the same start and goal as a given route */

void clear_failed_route(int route)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  byte bVar4;
  int iVar5;
  T_failed_route *pfVar6;

  if (route != 0) {
    bVar1 = game_state.routes[route].from_x;
    bVar2 = game_state.routes[route].to_x;
    pfVar6 = game_state.failed_routes;
    bVar3 = game_state.routes[route].from_y;
    iVar5 = 8;
    bVar4 = game_state.routes[route].to_y;
    do {
      if ((((pfVar6->turns != 0) && (pfVar6->from_x == (bVar1 & 0xfe))) &&
          (pfVar6->from_y == (bVar3 & 0xfe))) &&
         ((pfVar6->to_x == (bVar2 & 0xfe) && (pfVar6->to_y == (bVar4 & 0xfe))))) {
        pfVar6->turns = 0;
      }
      pfVar6 = pfVar6 + 1;
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
  }
  return;
}
