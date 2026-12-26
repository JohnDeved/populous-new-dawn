#include "../original.h"

// 004a8c60
/* Set the turns a flame has left and how fast it grows or shrinks. */

void set_fire_lifetime(T_scenery *scenery,int turns)

{
  short sVar1;

  sVar1 = (short)turns;
  if (turns < 1) {
    scenery->burn_timer = sVar1;
    return;
  }
  if (0x25 < turns) {
    scenery->burn_timer = sVar1;
    return;
  }
  if (turns < 0x1c) {
    scenery->burn_timer = sVar1;
    scenery->draw_scale = scenery->flame_size;
    scenery->flame_growth = -(short)(scenery->flame_size / turns);
    return;
  }
  if (1 < turns + -0x1c) {
    scenery->burn_timer = sVar1;
    scenery->flame_growth = (short)(scenery->flame_size / (turns + -0x1c));
    return;
  }
  scenery->burn_timer = sVar1;
  scenery->draw_scale = scenery->flame_size;
  scenery->flame_growth = 0;
  return;
}
