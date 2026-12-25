#include "../original.h"

// 004651b0
/* Nearest cell where a balloon may stop */

undefined1 find_balloon_landing(T_vehicle *vehicle,uint *param_2,uint *param_3)

{
  uint *puVar1;
  T_vehicle *pvVar2;
  bool bVar3;
  undefined1 uVar4;
  ushort uVar5;
  bool bVar6;
  byte index;
  char cVar7;
  uint uVar8;
  short sVar9;
  uint uVar10;
  undefined1 uVar11;
  short sVar12;
  undefined1 local_1b;
  ushort local_18;
  undefined4 local_14;
  uint local_c;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  local_1b = 0;
  local_c = *param_2;
  uVar4 = (undefined1)(local_c >> 8);
  bVar6 = false;
  uVar11 = (undefined1)(local_c >> 0x18);
  uVar5 = CONCAT11(uVar11,uVar4) & 0xfffe;
  uVar8 = (uVar5 & 0xfe) * 2 | uVar5 & 0xfe00;
  uVar10 = (&game_state.cells[0].flags)[uVar8];
  if (((uVar10 & 0x200) == 0) && ((uVar10 & 4) == 0)) {
    bVar3 = true;
    for (pvVar2 = (T_vehicle *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
        pvVar2 != (T_vehicle *)0x0; pvVar2 = (T_vehicle *)object_by_id[pvVar2->cell_next]) {
      if ((pvVar2->class == 4) && (pvVar2 != vehicle)) {
        bVar3 = false;
        break;
      }
    }
    if (((bVar3) &&
        (((vehicle != (T_vehicle *)0x0 && (vehicle->passenger_count != 0)) ||
         ((terrain_categories[(&game_state.cells[0].category)[uVar8 * 4] & 0xf].kind & 0x3d) != 0)))
        ) && ((uVar10 & 2) == 0)) {
      bVar6 = true;
    }
  }
  if ((!bVar6) && (index = start_cell_search('\x02',0,0,0x10), index != 0)) {
    local_14 = (CONCAT11(uVar11,uVar4) & 0xfffe) & 0xfffffeff;
    do {
      cVar7 = next_search_cell(index,&frame_8.local_8,&frame_8.local_4);
      if (cVar7 == '\0') goto LAB_00465418;
      sVar9 = ((byte)((char)frame_8.local_8 * '\x02' + (char)local_14) + 1) * 0x100;
      bVar6 = false;
      sVar12 = ((byte)((char)frame_8.local_4 * '\x02' + PART(local_14,1,1)) + 1) * 0x100;
      local_18 = CONCAT11((char)((ushort)sVar12 >> 8),(char)((ushort)sVar9 >> 8)) & 0xfefe;
      uVar10 = (local_18 & 0xfe) * 2 | local_18 & 0xfe00;
      puVar1 = &game_state.cells[0].flags + uVar10;
      if ((*puVar1 & 0x204) == 0) {
        bVar3 = true;
        for (pvVar2 = (T_vehicle *)
                      object_by_id[(short)(&game_state.cells[0].first_object)[uVar10 * 2]];
            pvVar2 != (T_vehicle *)0x0; pvVar2 = (T_vehicle *)object_by_id[pvVar2->cell_next]) {
          if ((pvVar2->class == 4) && (pvVar2 != vehicle)) {
            bVar3 = false;
            break;
          }
        }
        if (((bVar3) &&
            (((vehicle != (T_vehicle *)0x0 && (vehicle->passenger_count != 0)) ||
             ((terrain_categories[(&game_state.cells[0].category)[uVar10 * 4] & 0xf].kind & 0x3d) !=
              0)))) && ((*puVar1 & 2) == 0)) {
          bVar6 = true;
        }
      }
    } while (!bVar6);
    local_1b = 1;
    local_14 = CONCAT22(sVar12,sVar9);
    local_c = local_14;
LAB_00465418:
    end_cell_search(index);
  }
  *param_3 = local_c;
  return local_1b;
}
