#include "../original.h"

// 0049a5d0
/* Release a cell search slot */

void end_cell_search(byte index)

{
  cell_search_ARRAY_0089290d[index].enabled = 0;
}
