#include "star_map.h"

// 00411500
/* Mouse buttons on the star map */
int star_map_mouse(int button, int down)
{
  int bit = button == 0xf0 ? LEFT_DOWN : button == 0xf1 ? 0x80 : button == 0xf2 ? 0x40 : 0;
  star_map_flags = down ? star_map_flags | bit : star_map_flags & ~bit;
  return 1;
}
