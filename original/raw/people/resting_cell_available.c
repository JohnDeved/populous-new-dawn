#include "../original.h"

// 004d55a0
/* Test whether people may rest in a cell: land, not blocked, no boat there. */

undefined4 resting_cell_available(T_cell *cell)

{
  T_person *person;
  bool bVar1;
  uint uVar2;
  int iVar3;
  undefined1 local_1;

  uVar2 = cell->flags;
  bVar1 = false;
  local_1 = 0;
  if (((uVar2 & 0x4206) == 0) &&
     (uVar2 = (uint)(cell->category & 0xf), (terrain_categories[uVar2].kind & 1) != 0)) {
    uVar2 = (uint)(short)cell->first_object;
    person = (T_person *)object_by_id[uVar2];
    while (person != (T_person *)0x0) {
      if (bVar1) goto LAB_004d563f;
      bVar1 = false;
      if (person->class == 1) {
        iVar3 = has_active_order(person,0x18);
        if (iVar3 != 0) goto LAB_004d5623;
      }
      else if ((person->class == 4) && ((unit_type_array_vehicle[person->model].flags & 1) == 0)) {
LAB_004d5623:
        bVar1 = true;
      }
      uVar2 = (uint)person->cell_next;
      person = (T_person *)object_by_id[uVar2];
    }
    if (!bVar1) {
      local_1 = 1;
    }
  }
LAB_004d563f:
  return CONCAT31((int3)(uVar2 >> 8),local_1);
}
