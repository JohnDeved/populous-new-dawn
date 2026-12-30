#include "star_map.h"

SMALL void choose_open_level(int step)
{
  int level = star_map_bodies[star_map_body].level;
  do {
    level += step;
    if (level < 1) level = LEVELS;
    if (level > LEVELS) level = 1;
  } while (!is_level_open(level));
  star_map_body = star_map_body_of(level);
}

// 004112c0
/* Keys on the star map */
int star_map_key(int key, int down)
{
  if (!down) return 1;
  switch (key) {
  case 1:
    if (!(star_map_flags & CLOSING_IN)) open_star_map_menu();
    break;
  case 0x1c: launch_level(); break;
  case 0xcb: choose_open_level(-1); break;
  case 0xcd: choose_open_level(1); break;
  }
  return 1;
}
