#include "../original.h"

// 00450d50
/* Shade that buildings and scenery cast on a cell */

byte calc_cell_shade(T_cell *cell)

{
  T_object *poVar1;
  int iVar2;
  ushort uVar3;
  T_object *poVar4;

  iVar2 = 0;
  uVar3 = cell->building & 0x3ff;
  if ((uVar3 != 0) && ((cell->flags & 0x200) != 0)) {
    poVar4 = (T_object *)0x0;
    if ((uVar3 != 0) &&
       ((poVar1 = object_by_id[cell->building & 0x3ff], (poVar1->flags2 & 1) == 0 &&
        (poVar1->class != 0)))) {
      poVar4 = poVar1;
    }
    if (poVar4 != (T_object *)0x0) {
      if ((poVar4->state == 1) && ((unit_type_array_building[poVar4->model].flags & 0x100) == 0)) {
        iVar2 = ((int)unit_type_array_building[poVar4->model].shade * (int)(char)poVar4->draw_stage)
                / 3;
      }
      else {
        iVar2 = (int)unit_type_array_building[poVar4->model].shade;
      }
    }
  }
  for (poVar4 = object_by_id[(short)cell->first_object]; poVar4 != (T_object *)0x0;
      poVar4 = object_by_id[poVar4->cell_next]) {
    if (0xf < iVar2) goto LAB_00450e1e;
    if (poVar4->class == 5) {
      iVar2 = iVar2 + (char)unit_type_array_scenery[poVar4->model].shade;
    }
  }
  if (0xf < iVar2) {
LAB_00450e1e:
    iVar2 = 0xf;
  }
  return (byte)iVar2;
}
