#include "star_map.h"

// 004125a0
/* Place a body on its orbit, move it on, and then all that circle around it */
void step_star_map_orbits(int number)
{
  T_star_map_body *body = &star_map_bodies[number];
  const T_star_map_ring *ring = &star_map_rings[body->ring];
  float middle[3] = { 0, 0, 0 };
  if (number != star_map_sun) copy_place(middle, &star_map_bodies[ring->parent].x);
  body->x = cosine(body->angle) * (double)ring->radius + middle[0];
  body->y = middle[1];
  body->z = sine(body->angle) * (double)ring->radius + middle[2];
  copy_place(&body->node->x, &body->x);
  body->node->flags = number == star_map_body ? 3 : 1;
  body->angle += body->speed * (double)star_map_seconds * 10.0;
  while (body->angle >= 360) body->angle -= 360;
  while (body->angle < 0) body->angle += 360;
  for (int i = 0; i < body->ring_count; i++) {
    const T_star_map_ring *around = &star_map_rings[body->rings[i]];
    for (int k = 0; k < around->body_count; k++) step_star_map_orbits(around->bodies[k]);
  }
}
