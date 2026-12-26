#include "flights.h"

// New rings follow the old ones without a gap
SMALL void add_rings(T_reward_light *light, int count)
{
  if (!light->brightness) return;
  for (int i = 0; i < count; i++) {
    light->rings[light->next_ring] = (T_light_ring){light->radius_start + i + 1, light->brightness};
    if (light->rings_alive < light->radius_end) light->rings_alive++;
    if (++light->next_ring >= light->radius_end) light->next_ring = 0;
  }
}

SMALL void grow_rings(T_reward_light *light)
{
  int waiting = light->rings_alive;
  for (int i = 0; i < light->radius_end && waiting > 0; i++) {
    T_light_ring *ring = &light->rings[i];
    if (!ring->radius) continue;
    waiting--;
    ring->radius += light->speed;
    if (ring->radius - light->radius_start >= light->radius_end) {
      ring->radius = 0;
      light->rings_alive--;
    }
  }
}

// 00481290
/* One frame of such a light. True: it is over */
int step_light(T_reward_light *light)
{
  int over = 0, rings = light->speed;
  if (light->next_step) {
    light->next_step = 0;
    light->frames = 0;
    if (++light->step >= light->steps) return 1;
  }
  if (session_flags & PAUSED) return 0;
  int step = light->step, length = light->plan[step].frames;
  if (step == 1) light->brightness = light->brightness_full * light->frames / length;
  else if (step == 3) light->brightness = (length - light->frames) * light->brightness_full / length;
  else if (step != 2) rings = 0;
  if (light->frames >= length) {
    if (step == 4) over = 1;
    else if (step >= 1 && step <= 3) light->next_step = 1;
  }
  grow_rings(light);
  add_rings(light, rings);
  light->angle += light->spin;
  light->frames++;
  return over;
}
