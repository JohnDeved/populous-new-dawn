#include "../original.h"

// 00464ce0
/* Nearest cell where a boat may stop */

undefined1 find_boat_landing(T_object *param_1,undefined4 *param_2,undefined4 *param_3)

{
  byte bVar1;
  T_object *poVar2;
  undefined1 uVar3;
  ushort uVar4;
  bool bVar5;
  bool bVar6;
  byte bVar7;
  char cVar8;
  short sVar9;
  uint uVar10;
  uint uVar11;
  undefined1 uVar12;
  short sVar13;
  undefined1 local_1b;
  ushort local_18;
  undefined4 local_14;
  undefined4 local_c;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  local_1b = 0;
  local_c = *param_2;
  uVar3 = (undefined1)((uint)local_c >> 8);
  bVar5 = false;
  uVar12 = (undefined1)((uint)local_c >> 0x18);
  uVar4 = CONCAT11(uVar12,uVar3) & 0xfffe;
  uVar10 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
  uVar11 = (&game_state.cells[0].flags)[uVar10];
  if (((uVar11 & 0x200) == 0) && ((uVar11 & 4) == 0)) {
    bVar6 = true;
    for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar10 * 2]];
        poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
      if ((poVar2->class == 4) && (poVar2 != param_1)) {
        bVar6 = false;
        break;
      }
    }
    if (bVar6) {
      bVar7 = terrain_categories[(&game_state.cells[0].category)[uVar10 * 4] & 0xf].kind;
      if ((bVar7 & 0x3c) == 0) {
        if ((bVar7 & 2) != 0) {
          bVar5 = true;
        }
      }
      else if (((uVar11 & 0x1000000) != 0) && ((bVar7 & 0x10) == 0)) {
        bVar5 = true;
      }
    }
  }
  if (bVar5) {
    local_1b = 1;
  }
  else {
    bVar7 = start_cell_search('\x02',0,0,0x10);
    if (bVar7 != 0) {
      local_14 = (CONCAT11(uVar12,uVar3) & 0xfffe) & 0xfffffeff;
      do {
        cVar8 = next_search_cell(bVar7,&frame_8.local_8,&frame_8.local_4);
        if (cVar8 == '\0') goto LAB_00464f58;
        bVar5 = false;
        sVar9 = ((byte)((char)frame_8.local_8 * '\x02' + (char)local_14) + 1) * 0x100;
        sVar13 = ((byte)((char)frame_8.local_4 * '\x02' + PART(local_14,1,1)) + 1) * 0x100;
        local_18 = CONCAT11((char)((ushort)sVar13 >> 8),(char)((ushort)sVar9 >> 8)) & 0xfefe;
        uVar11 = (local_18 & 0xfe) * 2 | local_18 & 0xfe00;
        if (((&game_state.cells[0].flags)[uVar11] & 0x204) == 0) {
          bVar6 = true;
          for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar11 * 2]];
              poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
            if ((poVar2->class == 4) && (param_1 != poVar2)) {
              bVar6 = false;
              break;
            }
          }
          if (bVar6) {
            bVar1 = terrain_categories[(&game_state.cells[0].category)[uVar11 * 4] & 0xf].kind;
            if ((bVar1 & 0x3c) == 0) {
              if ((bVar1 & 2) != 0) goto LAB_00464f37;
            }
            else if (((*(byte *)((int)&game_state.cells[0].flags + uVar11 * 4 + 3) & 1) != 0) &&
                    ((bVar1 & 0x10) == 0)) {
LAB_00464f37:
              bVar5 = true;
            }
          }
        }
      } while (!bVar5);
      local_1b = 1;
      local_14 = CONCAT22(sVar13,sVar9);
      local_c = local_14;
LAB_00464f58:
      end_cell_search(bVar7);
    }
  }
  *param_3 = local_c;
  return local_1b;
}
