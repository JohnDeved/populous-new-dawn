#include "../original.h"

// 004eef50
/* Free all objects and clear T_cell lists, buildings and most cell flags */

void clear_objects_and_cells(void)

{
  byte *pbVar1;
  int iVar2;
  uint *puVar3;
  T_object *poVar4;
  T_object *poVar5;
  uint uVar6;
  uint uVar7;

  poVar4 = first_object;
  if (first_object < unit_array_ptr_end_1) {
    do {
      poVar4->class = 0;
      poVar5 = poVar4 + 1;
      poVar4->flags2 = poVar4->flags2 & 0xfffffffe;
      poVar4 = poVar5;
    } while (poVar5 < unit_array_ptr_end_1);
  }
  for (uVar7 = 0; (int)uVar7 < 0x10000; uVar7 = uVar7 + 1) {
    uVar6 = (uVar7 & 0xfe) * 2 | uVar7 & 0xfe00;
    iVar2 = uVar6 * 4;
    puVar3 = &game_state.cells[0].flags + uVar6;
    pbVar1 = &game_state.cells[0].object_shadow + iVar2;
    *pbVar1 = *pbVar1 & 0xf0;
    (&game_state.cells[0].first_object)[uVar6 * 2] = 0;
    (&game_state.cells[0].building)[uVar6 * 2] = (&game_state.cells[0].building)[uVar6 * 2] & 0xfc00
    ;
    (&game_state.cells[0].building)[uVar6 * 2] = 0;
    (&game_state.cells[0].site_and_towers)[iVar2] = 0;
    pbVar1 = &game_state.cells[0].territory + iVar2;
    *pbVar1 = *pbVar1 & 0xf0;
    *puVar3 = *puVar3 & 0xfbfec063;
  }
  rebuild_object_lists();
  return;
}
