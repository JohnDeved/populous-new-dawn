#include "flights.h"

// 004811a0
/* Set up the light at the button where a reward arrives */
void start_arrival_light(short x, short y)
{
  T_reward_light *light = &arrival_light;
  clear_record(light, sizeof *light);
  light->active = 1;
  show_panel_to_player();
  light->x = x;
  light->y = y;
  PLAN(light, STEP(0, 0), STEP(1, 1), STEP(2, 1), STEP(3, 8), STEP(4, 8));
  light->brightness_full = 0x1000;
  light->radius_end = 0x30;
  light->radius_start = 2;
  light->speed = 0x10;
  light->spin = 2;
  light->tint = 2;
}
