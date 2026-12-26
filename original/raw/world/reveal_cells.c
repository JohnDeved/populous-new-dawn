#include "../original.h"

// 00450610
/* Reveal one cell, a round area or the whole map; mode 0 hides the whole map */

void reveal_cells(int param_1,ushort param_2)

{
  uint *puVar1;
  uint uVar2;
  byte bVar3;
  char cVar4;
  T_cell *pcVar5;
  uint uVar6;
  T_object *poVar7;
  T_object *poVar8;
  int iVar9;
  char local_c;
  char cStack_b;
  struct __attribute__((packed)) { undefined2 auStack_8[2]; uint local_4; } frame_8;

  switch(param_1) {
  case 0:
    pcVar5 = game_state.cells;
    iVar9 = 0x4000;
    do {
      pcVar5->flags = pcVar5->flags & 0xfffffff7;
      pcVar5 = pcVar5 + 1;
      iVar9 = iVar9 + -1;
    } while (iVar9 != 0);
    if (landscape_mode == 3) {
      update_cell_shading(0,0x40);
      return;
    }
    break;
  case 1:
    pcVar5 = game_state.cells;
    iVar9 = 0x4000;
    do {
      poVar7 = (T_object *)0x0;
      if ((pcVar5->flags & 8) == 0) {
        poVar8 = object_by_id[(short)pcVar5->first_object];
        while ((poVar7 = (T_object *)0x0, poVar8 != (T_object *)0x0 &&
               ((poVar8->class != 5 ||
                (poVar7 = poVar8, (unit_type_array_scenery[poVar8->model].flags & 4) == 0))))) {
          poVar8 = object_by_id[poVar8->cell_next];
        }
      }
      pcVar5->flags = pcVar5->flags | 8;
      if (poVar7 != (T_object *)0x0) {
        add_timber_to_searches(poVar7);
      }
      pcVar5 = pcVar5 + 1;
      iVar9 = iVar9 + -1;
    } while (iVar9 != 0);
    if (landscape_mode == 3) {
      update_cell_shading(0,0x40);
      return;
    }
    break;
  case 2:
  case 5:
    if (param_1 != 2) {
      bVar3 = 0xe;
    }
    else {
      bVar3 = 5;
    }
    bVar3 = start_cell_search('\x02',0,0,bVar3);
    if (bVar3 != 0) {
      cVar4 = next_search_cell(bVar3,&frame_8.local_4,(uint *)frame_8.auStack_8);
      while (cVar4 != '\0') {
        local_c = (char)param_2;
        local_c = (char)frame_8.local_4 * '\x02' + local_c;
        cStack_b = (char)(param_2 >> 8);
        cStack_b = (char)frame_8.auStack_8[0] * '\x02' + cStack_b;
        uVar6 = (CONCAT11(cStack_b,local_c) & 0xfe) * 2 | CONCAT11(cStack_b,local_c) & 0xfe00;
        puVar1 = &game_state.cells[0].flags + uVar6;
        uVar2 = *puVar1;
        if ((uVar2 & 8) == 0) {
          poVar7 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar6 * 2]];
          while ((poVar8 = (T_object *)0x0, poVar7 != (T_object *)0x0 &&
                 ((poVar7->class != 5 ||
                  (poVar8 = poVar7, (unit_type_array_scenery[poVar7->model].flags & 4) == 0))))) {
            poVar7 = object_by_id[poVar7->cell_next];
          }
          *puVar1 = uVar2 | 8;
          if (poVar8 != (T_object *)0x0) {
            add_timber_to_searches(poVar8);
          }
          if ((param_1 == 2) && (landscape_mode == 3)) {
            update_cell_shading(CONCAT11(cStack_b,local_c),1);
          }
        }
        cVar4 = next_search_cell(bVar3,&frame_8.local_4,(uint *)frame_8.auStack_8);
      }
      end_cell_search(bVar3);
      return;
    }
    break;
  case 3:
  case 4:
    uVar6 = (param_2 & 0xfe) * 2 | param_2 & 0xfe00;
    uVar2 = (&game_state.cells[0].flags)[uVar6];
    poVar7 = (T_object *)0x0;
    if ((uVar2 & 8) == 0) {
      poVar8 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar6 * 2]];
      while ((poVar7 = (T_object *)0x0, poVar8 != (T_object *)0x0 &&
             ((poVar8->class != 5 ||
              (poVar7 = poVar8, (unit_type_array_scenery[poVar8->model].flags & 4) == 0))))) {
        poVar8 = object_by_id[poVar8->cell_next];
      }
    }
    (&game_state.cells[0].flags)[uVar6] = uVar2 | 8;
    if (poVar7 != (T_object *)0x0) {
      add_timber_to_searches(poVar7);
    }
    if ((param_1 != 4) && (landscape_mode == 3)) {
      update_cell_shading(param_2,1);
    }
  }
  return;
}
