#include "star_map.h"

// 00455410
/* Slide the camera, and turn the planets a step. Everything is drawn outside */
void move_star_map_camera(void)
{
  ease_star_map_camera(&star_map_eye, 30);
  ease_star_map_camera(&star_map_look, 60);
  for (int i = 0; i < star_map_body_count; i++) {
    T_star_map_planet *planet = (T_star_map_planet *)star_map_bodies[i].node;
    planet->across += .02f;
    if (planet->across > 1) planet->across -= 1;
  }
}
