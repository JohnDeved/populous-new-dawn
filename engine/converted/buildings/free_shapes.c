#include "../original.h"

// 0040c910
/* Free the building shape table */

void free_shapes(void)

{
  free_sprite_array(&shapes_resource);
  return;
}
