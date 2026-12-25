#include "../original.h"

// 0044e860
/* Ground height plus half the height of a building or scenery there */

undefined4 height_of_thing_at(ushort param_1,undefined4 param_2)

{
  T_object *poVar1;
  ushort uVar2;
  int iVar3;
  uint uVar4;
  short sVar5;
  T_object *poVar6;
  undefined2 local_2;

  iVar3 = calc_point_height(param_1,(ushort)param_2);
  sVar5 = (short)iVar3;
  local_2 = CONCAT11(PART(param_2,1,1),(char)(param_1 >> 8));
  uVar4 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  uVar2 = (&game_state.cells[0].building)[uVar4 * 2] & 0x3ff;
  if ((uVar2 == 0) || ((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) == 0)) {
    uVar4 = (uint)(short)(&game_state.cells[0].first_object)[uVar4 * 2];
    poVar1 = object_by_id[uVar4];
    while ((poVar6 = (T_object *)0x0, poVar1 != (T_object *)0x0 &&
           ((poVar1->class != 5 ||
            (uVar4 = 0, poVar6 = poVar1,
            (unit_type_array_scenery[poVar1->model].flags & 0x10000) != 0))))) {
      uVar4 = (uint)poVar1->cell_next;
      poVar1 = object_by_id[uVar4];
    }
  }
  else {
    uVar4 = (uint)uVar2;
    poVar6 = object_by_id[uVar4];
  }
  if (poVar6 != (T_object *)0x0) {
    uVar4 = (int)objs0_mem[(short)poVar6->sprite].bounds_max[1] / 2;
    sVar5 = sVar5 + (short)uVar4;
  }
  return CONCAT22((short)(uVar4 >> 0x10),sVar5);
}
