#include "../original.h"

// 004f4680
/* Best cell to hit for a computer spell */

undefined4
choose_spell_target(int param_1,undefined4 param_2,uint param_3,ushort *param_4,int param_5)

{
  byte bVar1;
  T_object *poVar2;
  T_person *ppVar3;
  byte bVar4;
  ushort uVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  int iVar9;
  int local_c;
  uint local_8;
  int local_4;

  *param_4 = (ushort)param_3;
  local_4 = 0;
  switch(param_2) {
  case 1:
  case 5:
  case 6:
  case 10:
  case 0xc:
  case 0xe:
  case 0xf:
  case 0x10:
  case 0x13:
    return 1;
  case 2:
  case 7:
    iVar9 = 0;
    for (ppVar3 = (T_person *)
                  object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((param_3 & 0xfe) * 2 | param_3 & 0xfe00) * 2]]; ppVar3 != (T_person *)0x0;
        ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
      if ((ppVar3->class == 1) && (ppVar3->tribe != -1)) {
        if ((((ppVar3->flags2 & 0x10000) == 0) &&
            (((ppVar3->model != 1 && (ppVar3->model != 8)) && (ppVar3->state != 0x17)))) &&
           (((ppVar3->flags4 & 0x1000) == 0 &&
            (iVar8 = spy_shows_tribe(ppVar3,(int)*(char *)(param_1 + 0xc22)), iVar8 == 0)))) {
          bVar4 = *(byte *)(param_1 + 0xc22);
          if ((bVar4 == 0xff) || ((bVar1 = ppVar3->tribe, bVar1 == 0xff || (bVar4 == bVar1)))) {
            bVar4 = 1;
          }
          else {
            bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
          }
          if (bVar4 == 0) {
            iVar9 = iVar9 + 1;
            goto LAB_004f476e;
          }
        }
        iVar9 = iVar9 + -1;
      }
LAB_004f476e:
    }
    if (0 < iVar9) {
      local_8 = param_3 & 0xffff;
      local_4 = iVar9;
    }
    local_c = 0x30;
    iVar9 = 0;
    do {
      iVar8 = 0;
      uVar5 = spiral_cell(param_3,iVar9,0);
      for (ppVar3 = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 2]]; ppVar3 != (T_person *)0x0;
          ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
        if ((ppVar3->class == 1) && (ppVar3->tribe != -1)) {
          if (((ppVar3->flags2 & 0x10000) == 0) &&
             ((((ppVar3->model != 1 && (ppVar3->model != 8)) && (ppVar3->state != 0x17)) &&
              (((ppVar3->flags4 & 0x1000) == 0 &&
               (iVar6 = spy_shows_tribe(ppVar3,(int)*(char *)(param_1 + 0xc22)), iVar6 == 0)))))) {
            bVar4 = *(byte *)(param_1 + 0xc22);
            if ((bVar4 == 0xff) || ((bVar1 = ppVar3->tribe, bVar1 == 0xff || (bVar4 == bVar1)))) {
              bVar4 = 1;
            }
            else {
              bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
            }
            if (bVar4 == 0) {
              iVar8 = iVar8 + 1;
              goto LAB_004f485e;
            }
          }
          iVar8 = iVar8 + -1;
        }
LAB_004f485e:
      }
      if (local_4 < iVar8) {
        local_8 = (uint)uVar5;
        local_4 = iVar8;
      }
      local_c = local_c + -1;
      iVar9 = iVar9 + 1;
    } while (local_c != 0);
    if (local_4 != 0) {
      *param_4 = (ushort)local_8;
      return 1;
    }
    break;
  case 3:
  case 4:
  case 8:
    if (((param_5 != 0) && (*(char *)(param_5 + 0x2a) == '\x01')) &&
       (*(char *)(param_5 + 0x2b) == '\a')) {
      *param_4 = (ushort)param_3;
      return 1;
    }
    uVar7 = (param_3 & 0xfe) * 2 | param_3 & 0xfe00;
    for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
        poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
      bVar4 = *(byte *)(param_1 + 0xc22);
      if (((bVar4 == 0xff) || (bVar1 = poVar2->tribe, bVar1 == 0xff)) || (bVar4 == bVar1)) {
        bVar4 = 1;
      }
      else {
        bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
      }
      if (bVar4 == 0) {
        if (poVar2->class == 1) {
          iVar9 = 0;
          for (ppVar3 = (T_person *)
                        object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
              ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
            if ((ppVar3->class == 1) && (ppVar3->tribe != -1)) {
              if (((ppVar3->flags2 & 0x10000) == 0) &&
                 ((((ppVar3->model != 1 && (ppVar3->model != 8)) && (ppVar3->state != 0x17)) &&
                  (((ppVar3->flags4 & 0x1000) == 0 &&
                   (iVar8 = spy_shows_tribe(ppVar3,(int)*(char *)(param_1 + 0xc22)), iVar8 == 0)))))
                 ) {
                bVar4 = *(byte *)(param_1 + 0xc22);
                if ((bVar4 == 0xff) || ((bVar1 = ppVar3->tribe, bVar1 == 0xff || (bVar4 == bVar1))))
                {
                  bVar4 = 1;
                }
                else {
                  bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
                }
                if (bVar4 == 0) {
                  iVar9 = iVar9 + 1;
                  goto LAB_004f49f6;
                }
              }
              iVar9 = iVar9 + -1;
            }
LAB_004f49f6:
          }
          if (5 < iVar9) {
            *param_4 = (ushort)param_3;
            return 1;
          }
        }
        else if ((poVar2->class == 2) && (poVar2->state == 2)) {
          PART(local_c,0,2) = CONCAT11((char)(poVar2->y >> 8),(char)(poVar2->x >> 8)) & 0xfefe;
          *param_4 = (ushort)local_c;
          return 1;
        }
      }
    }
    local_c = 0;
    local_4 = 0;
    do {
      uVar5 = spiral_cell(param_3,local_c,0);
      uVar7 = (uVar5 & 0xfe) * 2 | uVar5 & 0xfe00;
      local_c = local_c + 1;
      for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        bVar4 = *(byte *)(param_1 + 0xc22);
        if (((bVar4 == 0xff) || (bVar1 = poVar2->tribe, bVar1 == 0xff)) || (bVar4 == bVar1)) {
          bVar4 = 1;
        }
        else {
          bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
        }
        if (bVar4 == 0) {
          if (poVar2->class == 1) {
            iVar9 = 0;
            for (ppVar3 = (T_person *)
                          object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
                ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
              if ((ppVar3->class == 1) && (ppVar3->tribe != -1)) {
                if (((((ppVar3->flags2 & 0x10000) == 0) &&
                     ((ppVar3->model != 1 && (ppVar3->model != 8)))) && (ppVar3->state != 0x17)) &&
                   (((ppVar3->flags4 & 0x1000) == 0 &&
                    (iVar8 = spy_shows_tribe(ppVar3,(int)*(char *)(param_1 + 0xc22)), iVar8 == 0))))
                {
                  bVar4 = *(byte *)(param_1 + 0xc22);
                  if ((bVar4 == 0xff) ||
                     ((bVar1 = ppVar3->tribe, bVar1 == 0xff || (bVar4 == bVar1)))) {
                    bVar4 = 1;
                  }
                  else {
                    bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
                  }
                  if (bVar4 == 0) {
                    iVar9 = iVar9 + 1;
                    goto LAB_004f4bb2;
                  }
                }
                iVar9 = iVar9 + -1;
              }
LAB_004f4bb2:
            }
            if (5 < iVar9) {
              *param_4 = (ushort)param_3;
              return 1;
            }
          }
          else if ((poVar2->class == 2) && (poVar2->state == 2)) {
            PART(local_c,0,2) = CONCAT11((char)(poVar2->y >> 8),(char)(poVar2->x >> 8)) & 0xfefe;
            *param_4 = (ushort)local_c;
            return 1;
          }
        }
      }
      local_4 = local_4 + 1;
    } while (local_4 < 0xe0);
    break;
  case 9:
  case 0xb:
  case 0xd:
    if (((&game_state.cells[0].flags)[(param_3 & 0xfe) * 2 | param_3 & 0xfe00] & 0x200) == 0) {
      return 1;
    }
    iVar8 = 0;
    iVar9 = 0;
    do {
      uVar5 = spiral_cell(param_3,iVar9,0);
      if (((&game_state.cells[0].flags)[(uVar5 & 0xfe) * 2 | uVar5 & 0xfe00] & 0x200) == 0) {
        *param_4 = uVar5;
        return 1;
      }
      iVar8 = iVar8 + 1;
      iVar9 = iVar9 + 1;
    } while (iVar8 < 0x18);
    return 0;
  }
  return 0;
}
