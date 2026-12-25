#include "../original.h"

// 004ea3b0
/* Give an object a route, count the user and make the route shareable */

void attach_route(T_object *object,short param_2)

{
  byte *pbVar1;
  int iVar2;

  iVar2 = (int)param_2;
  PART(game_state,755254,2) = param_2;
  if (game_state.routes[iVar2].references < 1) {
    PART(game_state,755256,2) = PART(game_state,755256,2) + 1;
  }
  game_state.routes[iVar2].references = game_state.routes[iVar2].references + 1;
  object->route_step = 0;
  object->route = param_2;
  pbVar1 = &game_state.routes[iVar2].flags;
  *pbVar1 = *pbVar1 & 0xfb;
  return;
}
