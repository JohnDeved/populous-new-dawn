#include "star_map.h"

// 00412930
/* Number of the body of a level */
int star_map_body_of(int level)
{
  for (int i = 0; i < star_map_body_count; i++)
    if (star_map_bodies[i].level == level) return i;
  return 0;
}
