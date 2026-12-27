#include "../original.h"

// 0044ddc0
/* Empty the queue of marked cells */

void clear_terrain_queue(void)

{
  int iVar1;
  ushort *puVar2;
  uint *puVar3;

  puVar2 = marked_cells;
  for (iVar1 = 0x200; iVar1 != 0; iVar1 = iVar1 + -1) {
    puVar2[0] = 0;
    puVar2[1] = 0;
    puVar2 = puVar2 + 2;
  }
  puVar3 = marked_cell_redraws;
  for (iVar1 = 0x100; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar3 = 0;
    puVar3 = puVar3 + 1;
  }
  puVar3 = is_cell_marked;
  for (iVar1 = 0x1000; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar3 = 0;
    puVar3 = puVar3 + 1;
  }
  marked_cell_count = 0;
  return;
}
