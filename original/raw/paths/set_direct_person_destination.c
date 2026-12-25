#include "../original.h"

// 004e9dd0
/* Drop a person's route and walk straight to a point */

uint32_t set_direct_person_destination(T_person *person,uint *point)

{
  uint uVar1;
  uint uVar2;
  short sVar3;
  int iVar4;

  iVar4 = (int)person->route;
  if (iVar4 != 0) {
    person->route = 0;
    person->route_step = 0;
    sVar3 = game_state.routes[iVar4].references;
    if (((0 < sVar3) && (sVar3 = sVar3 + -1, game_state.routes[iVar4].references = sVar3, sVar3 < 1)
        ) && (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
             (game_state.routes[iVar4].flags & 4) == 0)) {
      game_state.routes[iVar4].flags = 0;
    }
  }
  uVar1 = *point;
  person->goal_x = (short)uVar1;
  person->goal_y = (short)(uVar1 >> 0x10);
  uVar1 = *point;
  uVar2 = person->flags2;
  person->waypoint_x = (short)uVar1;
  person->waypoint_y = (short)(uVar1 >> 0x10);
  person->turn_x = (short)uVar1;
  person->turn_y = (short)(uVar1 >> 0x10);
  person->flags2 = uVar2 | 0x1000;
  person->flags2 = uVar2 & 0xffffff7f | 0x1000;
  return;
}
