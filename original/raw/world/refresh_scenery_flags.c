#include "../original.h"

// 0044fad0
/* Set cell flags 2 and 0x80000 from the scenery in a cell */

void refresh_scenery_flags(uint param_1)

{
  uint *puVar1;
  uint uVar2;
  T_object *poVar3;
  uint uVar4;
  bool bVar5;
  char local_1;

  bVar5 = false;
  local_1 = '\0';
  uVar4 = (param_1 & 0xfe) * 2 | param_1 & 0xfe00;
  puVar1 = &game_state.cells[0].flags + uVar4;
  uVar2 = *puVar1;
  for (poVar3 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]];
      poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
    if (bVar5) goto LAB_0044fb8c;
    bVar5 = false;
    if (poVar3->class == 5) {
      bVar5 = (unit_type_array_scenery[poVar3->model].flags & 0x80000) != 0;
      if (((unit_type_array_scenery[poVar3->model].flags & 0x100000) != 0) &&
         ((poVar3->model != 0xe || (poVar3->field_0x88 != '\x01')))) {
        local_1 = '\x01';
      }
    }
  }
  if (bVar5) {
LAB_0044fb8c:
    uVar4 = uVar2 | 2;
  }
  else {
    uVar4 = uVar2 & 0xfffffffd;
  }
  *puVar1 = uVar4;
  if (local_1 == '\0') {
    *puVar1 = *puVar1 & 0xfff7ffff;
  }
  else {
    *puVar1 = *puVar1 | 0x80000;
  }
  if (local_1 != (char)('\x01' - ((uVar2 & 0x80000) == 0))) {
    update_walk_masks(param_1,1);
  }
  return;
}
