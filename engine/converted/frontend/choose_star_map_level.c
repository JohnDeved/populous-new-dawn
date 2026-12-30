#include "star_map.h"

// 00412f00
/* Choose the body of a level, if it has one */
void choose_star_map_level(int level)
{
  int body = star_map_body_of(level);
  if (star_map_bodies[body].level == level) star_map_body = body;
}
