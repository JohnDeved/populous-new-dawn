#include "../original.h"

// 0044ee50
/* Test whether a building may cover a cell */

bool __cdecl
building_cell_valid(T_tribe *tribe,uint param_2,byte param_3,byte param_4,uint param_5,char param_6)

{
  sbyte tribe_00;
  ushort uVar1;
  T_object *poVar2;
  uint uVar3;
  bool bVar4;
  int iVar5;
  int iVar6;
  bool bVar7;
  char cVar8;
  char cVar9;
  char cVar10;
  char cVar11;
  ushort uVar12;
  uint uVar13;
  int iVar14;
  int iVar15;
  int iVar16;
  int iVar17;
  char cStack_8;
  char cStack_7;
  char cStack_6;
  char cStack_5;
  undefined1 uStack_4;
  undefined1 uStack_3;

  cVar8 = cStack_7;
  cVar11 = cStack_8;
  uVar13 = (param_2 & 0xfe) * 2 | param_2 & 0xfe00;
  tribe_00 = tribe->index;
  iVar14 = uVar13 * 4;
  bVar4 = false;
  uStack_4 = (undefined1)iVar14;
  uStack_3 = (undefined1)((uint)iVar14 >> 8);
  if (((&game_state.cells[0].flags)[uVar13] & 2) != 0) {
    for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar13 * 2]];
        poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
      if ((poVar2->class == 5) && ((unit_type_array_scenery[poVar2->model].flags & 0x200000) != 0))
      {
        bVar4 = true;
        break;
      }
    }
  }
  if (bVar4) {
    tribe->flags = tribe->flags | 0x20000000;
  }
  else {
    uVar3 = (&game_state.cells[0].flags)[uVar13];
    if ((uVar3 & 0x4010000) == 0) {
      if ((((((byte)session_flags & 8) == 0) && (tribe->player_type != 1)) &&
          (((byte)level_flags & 4) != 0)) && ((uVar3 & 8) == 0)) {
        tribe->flags = tribe->flags | 0x40000000;
        return false;
      }
      uVar1 = (&game_state.cells[0].building)[uVar13 * 2];
      uVar12 = uVar1 & 0x3ff;
      if (((uVar12 != 0) && ((ushort)param_5 != uVar12)) &&
         (((uVar3 & 0x400) == 0 ||
          (cVar10 = is_foreign_tower_plan((T_building_plan *)object_by_id[uVar1 & 0x3ff],tribe_00),
          cVar10 == '\0')))) {
        tribe->flags = tribe->flags | 0x800000;
        return false;
      }
      if (param_4 == 10) {
        terrain_cell_height_range(param_2);
        return false;
      }
      cStack_8 = (char)param_2;
      cVar10 = cStack_8;
      cStack_7 = (char)(param_2 >> 8);
      cVar9 = cStack_7;
      if (param_6 == '\0') {
        iVar17 = terrain_cell_height_range(param_2);
        if ((unit_type_array_building[param_4].flags & 0x200) == 0) {
          iVar15 = build_alt_diff2 - iVar17;
          iVar16 = build_alt_diff2;
        }
        else {
          iVar15 = boat_hut_alt_diff2 - iVar17;
          iVar16 = boat_hut_alt_diff2;
        }
        bVar4 = SBORROW4(iVar16,iVar17) != iVar15 < 0;
        cStack_8 = cVar11;
        cStack_7 = cVar8;
      }
      else {
        bVar4 = false;
        iVar17 = 3;
        cStack_8 = cStack_8 + -2;
        cStack_7 = cStack_7 + -2;
        cStack_5 = cStack_7;
        do {
          if (bVar4) break;
          iVar16 = 3;
          cStack_6 = cStack_8;
          do {
            if (bVar4) break;
            iVar15 = terrain_cell_height_range
                               (CONCAT13(uStack_3,CONCAT12(uStack_4,CONCAT11(cStack_5,cStack_6))));
            if ((unit_type_array_building[param_4].flags & 0x200) == 0) {
              iVar6 = build_alt_diff2 - iVar15;
              iVar5 = build_alt_diff2;
            }
            else {
              iVar6 = boat_hut_alt_diff2 - iVar15;
              iVar5 = boat_hut_alt_diff2;
            }
            if (SBORROW4(iVar5,iVar15) != iVar6 < 0) {
              bVar4 = true;
            }
            cStack_6 = cStack_6 + '\x02';
            iVar16 = iVar16 + -1;
          } while (iVar16 != 0);
          iVar17 = iVar17 + -1;
          cStack_5 = cStack_5 + '\x02';
        } while (iVar17 != 0);
      }
      bVar4 = !bVar4;
      if (!bVar4) {
        tribe->flags = tribe->flags | 0x10000000;
        return false;
      }
      cVar11 = neighbors_clear(param_2,param_5,
                               CONCAT13(bVar4,CONCAT12(cStack_7,CONCAT11(cStack_8,tribe_00))));
      if (cVar11 == '\0') {
        tribe->flags = tribe->flags | 0x800000;
        return false;
      }
      if ((param_3 & 0xf8) != 0) {
        if (param_4 < 0xd) {
          return bVar4;
        }
        if (0xe < param_4) {
          return bVar4;
        }
        if ((param_3 & 8) == 0) {
          return bVar4;
        }
        if ((terrain_categories[(&game_state.cells[0].category)[iVar14] & 0xf].kind & 1) == 0) {
          return false;
        }
        cVar11 = has_non_land(param_2,2);
        if (cVar11 == '\0') {
          return false;
        }
        return bVar4;
      }
      bVar7 = true;
      iVar14 = 3;
      cStack_7 = cVar9 + -2;
      do {
        if (!bVar7) goto LAB_0044f1b1;
        iVar17 = 3;
        cStack_8 = cVar10 + -2;
        do {
          if (!bVar7) break;
          if ((terrain_categories
               [(&game_state.cells[0].category)
                [((CONCAT11(cStack_7,cStack_8) & 0xfe) * 2 | CONCAT11(cStack_7,cStack_8) & 0xfe00) *
                 4] & 0xf].kind & 1) == 0) {
            bVar7 = false;
          }
          iVar17 = iVar17 + -1;
          cStack_8 = cStack_8 + '\x02';
        } while (iVar17 != 0);
        iVar14 = iVar14 + -1;
        cStack_7 = cStack_7 + '\x02';
      } while (iVar14 != 0);
      if (bVar7) {
        return bVar4;
      }
LAB_0044f1b1:
      tribe->flags = tribe->flags | 0x1000000;
      return false;
    }
  }
  if ((*(byte *)((int)&game_state.cells[0].flags + iVar14 + 2) & 1) != 0) {
    tribe->flags = tribe->flags | 0x4000000;
  }
  if ((*(byte *)((int)&game_state.cells[0].flags + iVar14 + 3) & 4) != 0) {
    tribe->flags = tribe->flags | 0x8000000;
  }
  return false;
}
