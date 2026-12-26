#include "../original.h"

// 00464f90
/* Test a cell for stopping: flat beach for boats, no building or scenery for balloons, no other
   vehicle */

undefined1 vehicle_can_land(T_object *param_1,undefined2 *param_2)

{
  uint uVar1;
  T_object *poVar2;
  bool bVar3;
  undefined1 uVar4;
  uint uVar5;
  ushort local_2;

  uVar4 = 0;
  local_2 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8)) & 0xfefe;
  uVar5 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  uVar1 = (&game_state.cells[0].flags)[uVar5];
  if ((uVar1 & 0x204) == 0) {
    if ((unit_type_array_vehicle[param_1->model].flags & 1) == 0) {
      if ((uVar1 & 0x1000000) != 0) {
        bVar3 = true;
        for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
            poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
          if ((poVar2->class == 4) && (poVar2 != param_1)) {
            bVar3 = false;
            break;
          }
        }
        if (((bVar3) &&
            ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 0x3c) != 0
            )) && ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 0x10
                   ) == 0)) {
          return 1;
        }
      }
    }
    else {
      bVar3 = true;
      for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((poVar2->class == 4) && (poVar2 != param_1)) {
          bVar3 = false;
          break;
        }
      }
      if ((bVar3) && ((uVar1 & 2) == 0)) {
        uVar4 = 1;
      }
    }
  }
  return uVar4;
}
