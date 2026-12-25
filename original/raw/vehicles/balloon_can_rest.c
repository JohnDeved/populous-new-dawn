#include "../original.h"

// 00465440
/* Test whether a balloon may stop at a point */

undefined1 balloon_can_rest(T_vehicle *vehicle,ushort *param_2)

{
  uint *puVar1;
  T_vehicle *pvVar2;
  bool bVar3;
  undefined1 uVar4;
  uint uVar5;
  ushort local_2;

  uVar4 = 0;
  local_2 = CONCAT11((char)(param_2[1] >> 8),(char)(*param_2 >> 8)) & 0xfefe;
  uVar5 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  puVar1 = &game_state.cells[0].flags + uVar5;
  if ((*puVar1 & 0x204) == 0) {
    bVar3 = true;
    for (pvVar2 = (T_vehicle *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
        pvVar2 != (T_vehicle *)0x0; pvVar2 = (T_vehicle *)object_by_id[pvVar2->cell_next]) {
      if ((pvVar2->class == 4) && (pvVar2 != vehicle)) {
        bVar3 = false;
        break;
      }
    }
    if (((bVar3) &&
        (((vehicle != (T_vehicle *)0x0 && (vehicle->passenger_count != 0)) ||
         ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 0x3d) != 0)))
        ) && ((*puVar1 & 2) == 0)) {
      uVar4 = 1;
    }
  }
  return uVar4;
}
