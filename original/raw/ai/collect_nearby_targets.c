#include "../original.h"

// 004f5950
/* List enemy people and buildings around a cell */

void collect_nearby_targets
               (int param_1,uint param_2,uint *param_3,uint *param_4,int param_5,int param_6)

{
  byte bVar1;
  byte bVar2;
  ushort uVar3;
  int iVar4;
  int iVar5;
  uint *puVar6;
  uint *puVar7;
  T_person *ppVar8;
  int local_14;
  int local_10;
  int local_c;
  int local_8;

  local_c = 0;
  local_14 = 0;
  local_10 = 0;
  puVar7 = param_4;
  puVar6 = param_3;
  for (ppVar8 = (T_person *)
                object_by_id
                [(short)(&game_state.cells[0].first_object)
                        [((param_2 & 0xfe) * 2 | param_2 & 0xfe00) * 2]]; ppVar8 != (T_person *)0x0;
      ppVar8 = (T_person *)object_by_id[ppVar8->cell_next]) {
    if (ppVar8->class == 1) {
      if ((((((ppVar8->flags2 & 0x10000) == 0) && (ppVar8->model != 1)) && (ppVar8->model != 8)) &&
          ((ppVar8->state != 0x17 && ((ppVar8->flags4 & 0x1000) == 0)))) &&
         (iVar4 = spy_shows_tribe(ppVar8,(int)*(char *)(param_1 + 0xc22)), iVar4 == 0)) {
        bVar2 = *(byte *)(param_1 + 0xc22);
        if (((bVar2 == 0xff) || (bVar1 = ppVar8->tribe, bVar1 == 0xff)) || (bVar2 == bVar1)) {
          bVar2 = 1;
        }
        else {
          bVar2 = game_state.alliances[(char)bVar2] & '\x01' << (bVar1 & 0x1f);
        }
        if ((bVar2 == 0) && (local_10 < param_5)) {
          local_10 = local_10 + 1;
          *puVar7 = (uint)ppVar8->id;
          puVar7 = puVar7 + 1;
        }
      }
    }
    else if (ppVar8->class == 2) {
      bVar2 = *(byte *)(param_1 + 0xc22);
      if (((bVar2 == 0xff) || (bVar1 = ppVar8->tribe, bVar1 == 0xff)) || (bVar2 == bVar1)) {
        bVar2 = 1;
      }
      else {
        bVar2 = game_state.alliances[(char)bVar2] & '\x01' << (bVar1 & 0x1f);
      }
      if ((bVar2 == 0) && (local_14 < param_5)) {
        local_14 = local_14 + 1;
        *puVar6 = (uint)ppVar8->id;
        puVar6 = puVar6 + 1;
      }
    }
  }
  local_8 = 0;
  iVar4 = (param_6 + 1) * param_6 * 4 + -1;
  if (0 < iVar4) {
    do {
      uVar3 = spiral_cell(param_2,local_c,0);
      local_c = local_c + 1;
      ppVar8 = (T_person *)
               object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [((uVar3 & 0xfe) * 2 | uVar3 & 0xfe00) * 2]];
      if (ppVar8 != (T_person *)0x0) {
        puVar7 = param_3 + local_14;
        puVar6 = param_4 + local_10;
        do {
          if (ppVar8->class == 1) {
            if ((((ppVar8->flags2 & 0x10000) == 0) && (ppVar8->model != 1)) &&
               ((ppVar8->model != 8 &&
                (((ppVar8->state != 0x17 && ((ppVar8->flags4 & 0x1000) == 0)) &&
                 (iVar5 = spy_shows_tribe(ppVar8,(int)*(char *)(param_1 + 0xc22)), iVar5 == 0))))))
            {
              bVar2 = *(byte *)(param_1 + 0xc22);
              if (((bVar2 == 0xff) || (bVar1 = ppVar8->tribe, bVar1 == 0xff)) || (bVar2 == bVar1)) {
                bVar2 = 1;
              }
              else {
                bVar2 = game_state.alliances[(char)bVar2] & '\x01' << (bVar1 & 0x1f);
              }
              if ((bVar2 == 0) && (local_10 < param_5)) {
                local_10 = local_10 + 1;
                *puVar6 = (uint)ppVar8->id;
                puVar6 = puVar6 + 1;
              }
            }
          }
          else if (ppVar8->class == 2) {
            bVar2 = *(byte *)(param_1 + 0xc22);
            if (((bVar2 == 0xff) || (bVar1 = ppVar8->tribe, bVar1 == 0xff)) || (bVar2 == bVar1)) {
              bVar2 = 1;
            }
            else {
              bVar2 = game_state.alliances[(char)bVar2] & '\x01' << (bVar1 & 0x1f);
            }
            if ((bVar2 == 0) && (local_14 < param_5)) {
              local_14 = local_14 + 1;
              *puVar7 = (uint)ppVar8->id;
              puVar7 = puVar7 + 1;
            }
          }
          ppVar8 = (T_person *)object_by_id[ppVar8->cell_next];
        } while (ppVar8 != (T_person *)0x0);
      }
    } while (((local_14 < param_5) || (local_10 < param_5)) &&
            (local_8 = local_8 + 1, local_8 < iVar4));
  }
  return;
}
