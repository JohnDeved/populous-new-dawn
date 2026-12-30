#include "star_map.h"

SMALL void begin_at(T_star_map_slide *slide, float x, float y, float z)
{
  slide->place[0] = slide->goal[0] = x;
  slide->place[1] = slide->goal[1] = y;
  slide->place[2] = slide->goal[2] = z;
}

// 00455180
/* The camera starts high above the sun. The original also reads a ball and clouds that it never draws */
void reset_star_map_camera(void)
{
  begin_at(&star_map_eye, 0, 2500, 200);
  begin_at(&star_map_look, 0, 0, 0);
}
