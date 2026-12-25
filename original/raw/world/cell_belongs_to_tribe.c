#include "../original.h"

// 0044edb0
/* Test one cell for a tribe's building or reincarnation site */

undefined4 cell_belongs_to_tribe(ushort param_1,int param_2)

{
  int iVar1;
  T_object *poVar2;
  ushort uVar3;
  uint uVar4;

  uVar4 = (param_1 & 0xfe) * 2 | param_1 & 0xfe00;
  iVar1 = uVar4 * 4;
  uVar3 = (&game_state.cells[0].building)[uVar4 * 2] & 0x3ff;
  if (uVar3 == 0) {
    if (((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 2) & 1) != 0) &&
       ((uint)((&game_state.cells[0].site_and_towers)[iVar1] & 0xf) - param_2 == 1)) {
      return 1;
    }
  }
  else {
    poVar2 = object_by_id[uVar3];
    if (((poVar2->class == 2) && (poVar2->tribe == param_2)) && (poVar2->model != 10)) {
      if (poVar2->state != 1) {
        return 1;
      }
      if ((unit_type_array_building[poVar2->model].flags & 0x100) != 0) {
        return 1;
      }
    }
  }
  return 0;
}
