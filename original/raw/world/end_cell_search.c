#include "../original.h"

// 0049a5d0
/* Release a cell search slot */

void end_cell_search(byte param_1)

{
  cell_search_ARRAY_0089290d[param_1].enabled = 0;
  return;
}
