#include "../original.h"

// 004ea400
/* Give an object a route and reserve it: not shared, kept without users */

void attach_reserved_route(T_object *object,short array_index)

{
  byte bVar1;
  int iVar2;

  iVar2 = (int)array_index;
  PART(game_state,755254,2) = array_index;
  if (game_state.routes[iVar2].references < 1) {
    PART(game_state,755256,2) = PART(game_state,755256,2) + 1;
  }
  game_state.routes[iVar2].references = game_state.routes[iVar2].references + 1;
  object->route_step = 0;
  object->route = array_index;
  bVar1 = game_state.routes[iVar2].flags & 0xfb;
  game_state.routes[iVar2].flags = bVar1;
  game_state.routes[iVar2].flags = bVar1 | 4;
  return;
}
