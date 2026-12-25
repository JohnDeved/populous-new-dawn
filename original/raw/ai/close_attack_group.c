#include "../original.h"

// 004d1910
/* Move single members to crowded cells so that Invisibility or Shield hits up to 6 */

void __cdecl
close_attack_group(T_tribe *tribe,int param_2,int param_3,int *param_4,uint *param_5,ushort param_6,
                  ushort param_7)

{
  int iVar1;
  bool bVar2;
  byte bVar3;
  ushort uVar4;
  undefined3 extraout_var;
  uint *puVar5;
  undefined3 extraout_var_00;
  int *piVar6;
  T_person *ppVar7;
  int iVar8;
  int local_18;
  int local_14;
  uint *local_10;
  int *local_c;
  int local_8;
  struct __attribute__((packed)) { short local_4; ushort local_2; } place_4;

  ppVar7 = tribe->people;
  if (ppVar7 != (T_person *)0x0) {
    do {
      bVar3 = is_person_in_task((T_building *)ppVar7,param_3 + 1);
      if (CONCAT31(extraout_var,bVar3) != 0) {
        bVar3 = (byte)(ppVar7->x >> 8);
        local_18 = -1;
        bVar2 = false;
        iVar8 = 0;
        uVar4 = (ushort)((CONCAT11((char)(ppVar7->y >> 8),bVar3) & 0xfe02) >> 1 | bVar3 & 0xfe) >> 1
        ;
        puVar5 = param_5;
        piVar6 = param_4;
        do {
          if (bVar2) goto LAB_004d19fc;
          if ((uint)uVar4 == *puVar5) {
            bVar2 = true;
            *piVar6 = *piVar6 + 1;
          }
          else if ((*puVar5 == 0) && (*piVar6 == 0)) {
            local_18 = iVar8;
          }
          piVar6 = piVar6 + 1;
          puVar5 = puVar5 + 1;
          iVar8 = iVar8 + 1;
        } while (iVar8 < 10);
        if ((!bVar2) && (local_18 != -1)) {
          param_5[local_18] = (uint)uVar4;
          param_4[local_18] = 1;
        }
      }
LAB_004d19fc:
      ppVar7 = (T_person *)ppVar7->next_in_list;
    } while (ppVar7 != (T_person *)0x0);
  }
  local_18 = 5;
  do {
    local_10 = param_5;
    local_c = param_4;
    local_14 = 0;
    do {
      if (*local_c == local_18) {
        uVar4 = (ushort)((int)(*local_10 * 0x10) >> 4);
        place_4.local_4 = uVar4 << 9;
        place_4.local_2 = ((uVar4 & 0xff80) * 2 | uVar4 & 0x7f) * 2 & 0xfe00;
        if (-local_18 != -6 && -1 < -local_18 + 6) {
          local_8 = 6 - local_18;
          do {
            iVar8 = 0;
            puVar5 = param_5;
            piVar6 = param_4;
            do {
              if ((((iVar8 != local_14) && (iVar1 = *piVar6, iVar1 != 0)) && (iVar1 < 6)) &&
                 (iVar1 <= *local_c)) {
                for (ppVar7 = (T_person *)object_by_id[(short)game_state.cells[*puVar5].first_object];
                    ppVar7 != (T_person *)0x0; ppVar7 = (T_person *)object_by_id[ppVar7->cell_next]) {
                  if (((ppVar7->class == 1) && (tribe->index == ppVar7->tribe)) &&
                     ((bVar3 = is_person_in_task((T_building *)ppVar7,param_3 + 1),
                      CONCAT31(extraout_var_00,bVar3) != 0 &&
                      ((person_state_types[ppVar7->state].flags & 8) != 0)))) {
                    order_walk_to(ppVar7,(uint *)&place_4.local_4);
                    break;
                  }
                }
                *piVar6 = *piVar6 + -1;
                *local_c = *local_c + 1;
              }
              puVar5 = puVar5 + 1;
              piVar6 = piVar6 + 1;
              iVar8 = iVar8 + 1;
            } while (iVar8 < 10);
            local_8 = local_8 + -1;
          } while (local_8 != 0);
        }
      }
      local_10 = local_10 + 1;
      local_c = local_c + 1;
      local_14 = local_14 + 1;
    } while (local_14 < 10);
    local_18 = local_18 + -1;
    if (local_18 == 0) {
      *(ushort *)(param_2 + 0x42) = param_6;
      *(ushort *)(param_2 + 0x44) = param_7;
      return;
    }
  } while( true );
}
