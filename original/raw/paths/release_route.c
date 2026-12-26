#include "../original.h"

// 004ea460
/* Take an object's T_route away; without users the route is freed unless reserved */

void release_route(T_object *object)

{
  short sVar1;
  int iVar2;

  iVar2 = (int)object->route;
  if (iVar2 != 0) {
    object->route_step = 0;
    object->route = 0;
    sVar1 = game_state.routes[iVar2].references;
    if (((0 < sVar1) && (sVar1 = sVar1 + -1, game_state.routes[iVar2].references = sVar1, sVar1 < 1)
        ) && (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
             (game_state.routes[iVar2].flags & 4) == 0)) {
      game_state.routes[iVar2].flags = 0;
    }
  }
  return;
}
