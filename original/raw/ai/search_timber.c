#include "../original.h"

// 004f89d0
/* Next spiral cells: a tree, or an idle person carrying wood */

undefined4 search_timber(T_tribe *tribe,ushort *param_2)

{
  T_object *poVar1;
  char cVar2;
  ushort uVar3;
  uint uVar4;
  int iVar5;
  int iVar6;

  if (param_2[2] < param_2[1]) {
    return 2;
  }
  iVar6 = 0;
  if ((char)param_2[5] != '\0') {
    do {
      uVar3 = spiral_cell(*param_2,param_2[1],0);
      param_2[1] = param_2[1] + 1;
      uVar4 = (uVar3 & 0xfe) * 2 | uVar3 & 0xfe00;
      if ((terrain_categories[(&game_state.cells[0].category)[uVar4 * 4] & 0xf].kind & 1) != 0) {
        for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]];
            poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
          if (poVar1->class == 1) {
            if (((tribe->index == poVar1->tribe) && (*(short *)&poVar1->draw_stage != 0)) &&
               (iVar5 = is_person_available(poVar1), iVar5 != 0)) {
              *param_2 = uVar3;
              param_2[3] = poVar1->id;
              return 5;
            }
          }
          else if (((poVar1->class == 5) &&
                   ((unit_type_array_scenery[poVar1->model].flags & 4) != 0)) &&
                  (cVar2 = standing_collision(&poVar1->x,'\x01'), cVar2 == '\0')) {
            *param_2 = uVar3;
            return 3;
          }
        }
      }
      iVar6 = iVar6 + 1;
    } while (iVar6 < (int)(uint)(byte)param_2[5]);
  }
  return 4;
}
