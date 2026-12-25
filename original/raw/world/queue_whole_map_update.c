#include "../original.h"

// 0044e850
/* Queue a terrain update of the whole map */

void queue_whole_map_update(void)

{
  queue_terrain_update(0,0x40,1);
  return;
}
