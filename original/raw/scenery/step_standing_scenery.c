#include "../original.h"

// 004a6f40
/* Scenery state 1: follow ground changes, regrow wood and count down removal. */

void step_standing_scenery(T_scenery *scenery)

{
  byte bVar1;
  short sVar2;

  if (scenery->height == 0) {
    scenery->flags2 = scenery->flags2 | 4;
  }
  scenery_ground_changed(scenery);
  if (((scenery->counter & 0xf) == 0) &&
     (bVar1 = scenery->model, (scenery_types[bVar1].flags & 5) != 0)) {
    if (scenery->wood < scenery_types[bVar1].wood) {
      take_wood((T_object *)scenery,(int)scenery->growth,-1);
    }
    else {
      scenery->growth = scenery_types[bVar1].growth;
    }
  }
  if ((scenery->burn_timer != 0) &&
     (sVar2 = scenery->burn_timer + -1, scenery->burn_timer = sVar2, sVar2 == 0)) {
    remove_scenery(scenery);
  }
  return;
}
