#include "../original.h"

// 004650d0
/* Test whether a cell is open water or flat beach without another vehicle */

undefined1 vehicle_can_float(T_object *param_1,undefined2 *param_2)

{
  byte bVar1;
  T_object *poVar2;
  bool bVar3;
  undefined1 uVar4;
  uint uVar5;
  ushort local_2;

  uVar4 = 0;
  local_2 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8)) & 0xfefe;
  uVar5 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  if (((&game_state.cells[0].flags)[uVar5] & 0x204) == 0) {
    bVar3 = true;
    for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
        poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
      if ((poVar2->class == 4) && (param_1 != poVar2)) {
        bVar3 = false;
        break;
      }
    }
    if (bVar3) {
      bVar1 = terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind;
      if ((bVar1 & 0x3c) == 0) {
        if ((bVar1 & 2) != 0) {
          uVar4 = 1;
        }
      }
      else if (((*(byte *)((int)&game_state.cells[0].flags + uVar5 * 4 + 3) & 1) != 0) &&
              ((bVar1 & 0x10) == 0)) {
        return 1;
      }
    }
  }
  return uVar4;
}
