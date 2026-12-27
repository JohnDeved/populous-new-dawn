#include "star_map.h"

SMALL void close_in(void)
{
  // Only before the first flight of all the camera waits, as in the original
  if (!(star_map_launched & 1)) {
    star_map_launched |= 1;
    star_map_launch_time = GetTickCount();
  }
  if (star_map_zoom < 1) star_map_flags |= START;
  else if (star_map_launch_time + 200 < GetTickCount()) star_map_zoom--;
}

SMALL void colour_rings(void)
{
  for (T_star_map_ring *ring = star_map_rings; ring < star_map_rings + star_map_ring_count; ring++) {
    ring->node->colour = 0;
    for (int i = 0; i < ring->body_count; i++) {
      if (ring->bodies[i] < star_map_next) continue;
      ring->node->colour = ring->bodies[i] == star_map_next ? 2 : 1;
      break;
    }
  }
}

// 00412230
/* Move the bodies and choose where the camera wants to be: behind the chosen body, seen from the sun */
void aim_star_map_camera(void)
{
  if (star_map_flags & CLOSING_IN) close_in();
  step_star_map_orbits(star_map_sun);
  colour_rings();
  const T_star_map_body *sun = &star_map_bodies[star_map_sun];
  float *look = star_map_look.goal, distance = 150;
  copy_place(look, &star_map_bodies[star_map_body].x);
  if (star_map_body == star_map_sun) {
    star_map_circling += star_map_seconds * 5.0;
    if (star_map_circling >= 360) star_map_circling = 0;
    distance = 500;
    look[0] = cosine(star_map_circling) * 800.0 + sun->x;
    look[1] = 200;
    look[2] = sine(star_map_circling) * 800.0 + sun->z;
  }
  float way[3] = { sun->x - look[0], sun->y - look[1], sun->z - look[2] };
  double unit = 1 / length_of(way);
  for (int i = 0; i < 3; i++) way[i] *= unit;
  double away = distance * (double)(star_map_zoom + 10) * (1 / 30.f);
  star_map_eye.goal[0] = look[0] - way[0] * away;
  star_map_eye.goal[1] = distance * (1 / 3.) * (star_map_zoom + 10) * (1 / 30.) + (look[1] - way[1] * away);
  star_map_eye.goal[2] = look[2] - way[2] * away;
}
