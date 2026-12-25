#include "../original.h"

// 004206d0
/* Set the flag that makes the next minimap draw recolour its land */

void request_minimap_land_repaint(void)

{
  landscape_flags_2 = landscape_flags_2 | 2;
  return;
}
