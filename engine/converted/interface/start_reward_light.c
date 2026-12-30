#include "flights.h"

// 00481090
/* Set up the light around a reward that comes to rest */
void start_reward_light(char kind, short x, short y)
{
  T_reward_light *light = &reward_light;
  clear_record(light, sizeof *light);
  light->active = 1;
  show_panel_to_player();
  light->x = x;
  light->y = y;
  PLAN(light, STEP(0, 0), STEP(1, 8), STEP(2, 200), STEP(3, 16), STEP(4, 16));
  light->brightness_full = 0x1000;
  light->radius_end = 0xa0;
  light->speed = 0x10;
  light->spin = 3;
  light->tint = kind == 1 ? 9 : 2;
}
