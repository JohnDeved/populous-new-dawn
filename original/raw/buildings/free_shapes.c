#include "../original.h"

// 0040c910
/* Free the building shape table */

void free_shapes(void)

{
  free_sprite_array(&objects_shapes_dat_sprite);
  return;
}
