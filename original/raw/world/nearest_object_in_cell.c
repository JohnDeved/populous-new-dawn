#include "../original.h"

// 0044fe80
/* Nearest object of a class and model in a cell */

T_object * nearest_object_in_cell(byte param_1,byte param_2,undefined2 *param_3,short *param_4)

{
  T_object *poVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  undefined2 local_a;
  int local_8;
  T_object *local_4;

  local_4 = (T_object *)0x0;
  local_a = CONCAT11((char)((ushort)param_3[1] >> 8),(char)((ushort)*param_3 >> 8));
  local_8 = 0xfffffff;
  for (poVar1 = object_by_id
                [(short)(&game_state.cells[0].first_object)
                        [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]]; poVar1 != (T_object *)0x0;
      poVar1 = object_by_id[poVar1->cell_next]) {
    if ((poVar1->class == param_1) && (poVar1->model == param_2)) {
      iVar3 = (int)*param_4 - (int)(short)poVar1->x;
      iVar4 = (int)param_4[1] - (int)(short)poVar1->y;
      iVar2 = iVar3;
      if (iVar3 < 0) {
        iVar2 = -iVar3;
      }
      iVar5 = iVar4;
      if (iVar4 < 0) {
        iVar5 = -iVar4;
      }
      if (0x8000 < iVar2) {
        iVar3 = 0x10000 - iVar2;
      }
      if (0x8000 < iVar5) {
        iVar4 = 0x10000 - iVar5;
      }
      iVar2 = isqrt(iVar3 * iVar3 + iVar4 * iVar4);
      if (iVar2 < local_8) {
        local_8 = iVar2;
        local_4 = poVar1;
      }
    }
  }
  return local_4;
}
