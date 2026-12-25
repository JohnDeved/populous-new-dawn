#include "../original.h"

// 004c6760
/* Every 64 turns: move or swap one resident between Huts so that smaller Huts can grow */

void swap_hut_residents(T_tribe *tribe)

{
  T_object **ppoVar1;
  byte bVar2;
  T_person *ppVar3;
  bool bVar4;
  ushort *puVar5;
  T_building *pbVar6;
  int iVar7;
  T_person *ppVar8;
  T_person *ppVar9;
  T_building *pbVar10;
  T_person *local_8;

  if ((((int)tribe->index + game_state.turn + 3 & 0x3f) != 0) ||
     (pbVar6 = tribe->buildings, pbVar10 = pbVar6, pbVar6 == (T_building *)0x0)) {
    return;
  }
  do {
    if ((pbVar10->state == 2) && (pbVar10->inside != 0)) {
      bVar2 = pbVar10->model;
      if (bVar2 != 0) {
        if (bVar2 < 3) {
          if ((short)unit_type_array_building[bVar2].growth_needed <= (short)pbVar10->growth) {
            iVar7 = 0;
            puVar5 = pbVar10->occupants;
            bVar4 = true;
            local_8 = (T_person *)0x0;
            do {
              ppVar9 = (T_person *)0x0;
              if (((*puVar5 != 0) &&
                  (ppVar8 = (T_person *)object_by_id[*puVar5], (ppVar8->flags2 & 1) == 0)) &&
                 (ppVar8->class != 0)) {
                ppVar9 = ppVar8;
              }
              ppVar8 = local_8;
              if ((ppVar9 != (T_person *)0x0) && (ppVar8 = ppVar9, ppVar9->model == 2)) {
                bVar4 = false;
                break;
              }
              local_8 = ppVar8;
              puVar5 = puVar5 + 1;
              iVar7 = iVar7 + 1;
            } while (iVar7 < 6);
            if ((bVar4) && (local_8 != (T_person *)0x0)) {
              if (pbVar6 == (T_building *)0x0) {
                return;
              }
              while ((((bVar2 = pbVar6->model, bVar2 != 1 && (bVar2 != 2)) || (pbVar6->state != 2))
                     || (((short)unit_type_array_building[bVar2].growth_needed <=
                          (short)pbVar6->growth ||
                         ((int)(uint)unit_type_array_building[bVar2].slots <= (int)pbVar6->inside)))
                     )) {
                pbVar6 = (T_building *)pbVar6->next_in_list;
                if (pbVar6 == (T_building *)0x0) {
                  return;
                }
              }
              order_enter_building(local_8,(int)pbVar6);
              local_8->flags3 = local_8->flags3 | 1;
              return;
            }
          }
        }
        else if (bVar2 == 3) {
          iVar7 = 0;
          puVar5 = pbVar10->occupants;
          do {
            ppVar9 = (T_person *)0x0;
            if (((*puVar5 != 0) &&
                (ppVar8 = (T_person *)object_by_id[*puVar5], (ppVar8->flags2 & 1) == 0)) &&
               (ppVar8->class != 0)) {
              ppVar9 = ppVar8;
            }
            if ((ppVar9 != (T_person *)0x0) && (ppVar9->state != 0xe)) {
              if (pbVar6 == (T_building *)0x0) {
                return;
              }
              goto LAB_004c6925;
            }
            puVar5 = puVar5 + 1;
            iVar7 = iVar7 + 1;
          } while (iVar7 < 6);
        }
      }
    }
    ppoVar1 = &pbVar10->next_in_list;
    pbVar10 = (T_building *)*ppoVar1;
    if ((T_building *)*ppoVar1 == (T_building *)0x0) {
      return;
    }
  } while( true );
LAB_004c6925:
  bVar2 = pbVar6->model;
  if (((bVar2 == 1) || (bVar2 == 2)) && (pbVar6->state == 2)) {
    if ((int)pbVar6->inside < (int)(uint)unit_type_array_building[bVar2].slots) {
      order_enter_building(ppVar9,(int)pbVar6);
      ppVar9->flags3 = ppVar9->flags3 | 1;
      return;
    }
    if (ppVar9->model == 2) {
      iVar7 = 0;
      puVar5 = pbVar6->occupants;
      bVar4 = true;
      local_8 = (T_person *)0x0;
      do {
        ppVar8 = (T_person *)0x0;
        if (((*puVar5 != 0) && (ppVar3 = (T_person *)object_by_id[*puVar5], (ppVar3->flags2 & 1) == 0)
            ) && (ppVar3->class != 0)) {
          ppVar8 = ppVar3;
        }
        ppVar3 = local_8;
        if ((ppVar8 != (T_person *)0x0) && (ppVar3 = ppVar8, ppVar8->model == 2)) {
          bVar4 = false;
          break;
        }
        local_8 = ppVar3;
        puVar5 = puVar5 + 1;
        iVar7 = iVar7 + 1;
      } while (iVar7 < 6);
      if (bVar4) {
        order_enter_building(ppVar9,(int)pbVar6);
        ppVar9->flags3 = ppVar9->flags3 | 1;
        if (local_8 == (T_person *)0x0) {
          return;
        }
        order_enter_building(local_8,(int)pbVar10);
        local_8->flags3 = local_8->flags3 | 1;
        return;
      }
    }
  }
  pbVar6 = (T_building *)pbVar6->next_in_list;
  if (pbVar6 == (T_building *)0x0) {
    return;
  }
  goto LAB_004c6925;
}
