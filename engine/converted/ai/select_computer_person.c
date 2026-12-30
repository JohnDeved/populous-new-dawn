#include "../original.h"

// 004f7dc0
/* Pick the nearest free person */

T_person * select_computer_person
                   (int param_1,uint param_2,uint param_3,uint param_4,int param_5,
                   undefined2 param_6,uint param_7)

{
  T_person *ppVar1;
  bool bVar2;
  bool bVar3;
  bool bVar4;
  int iVar5;
  int iVar6;
  bool bVar7;
  bool bVar8;
  bool bVar9;
  bool bVar10;
  bool bVar11;
  bool bVar12;
  bool bVar13;
  ushort local_34;
  byte local_32;
  byte bStack_31;
  byte local_30;
  byte bStack_2f;
  undefined2 local_2e;
  uint local_2c;
  undefined4 local_28;
  T_person *local_1c;

  local_1c = (T_person *)0x0;
  local_28 = 0x10000;
  bVar7 = (param_7 & 1) != 0;
  bVar8 = (param_7 & 2) == 0;
  bVar9 = (param_7 & 4) != 0;
  bVar10 = (param_7 & 8) == 0;
  bVar11 = (param_7 & 0x10) != 0;
  bVar12 = (param_7 & 0x20) == 0;
  bVar13 = (param_7 & 0x40) == 0;
  if (param_5 == 0) {
    local_2c = 0;
    do {
      if (((bVar12) ||
          ((((local_2c != 2 && (local_2c != 3)) && (local_2c != 4)) && (local_2c != 5)))) &&
         ((bVar10 || (local_2c != 5)))) {
        for (ppVar1 = *(T_person **)(param_1 + 0x881); ppVar1 != (T_person *)0x0;
            ppVar1 = (T_person *)ppVar1->next_in_list) {
          if (((((((ppVar1->assignment & 0x7000) >> 0xc == local_2c) &&
                 ((bVar13 || (iVar5 = is_in_tower((T_object *)ppVar1), iVar5 == 0)))) &&
                ((ppVar1->flags4 & 0x800) == 0)) &&
               ((iVar5 = is_needed_in_vehicle(ppVar1), iVar5 == 0 &&
                ((bVar7 || ((ppVar1->assignment & 0x804) == 0)))))) &&
              ((param_2 == 0xffffffff || ((param_2 == ppVar1->model || (param_3 == ppVar1->model))))
              )) && (((param_4 == 0xffffffff ||
                      (((ppVar1->flags2 & 0x800000) == 0 ||
                       (PART(local_28,0,2) = CONCAT11((char)(ppVar1->y >> 8),(char)(ppVar1->x >> 8)),
                       ((&game_state.cells[0].building)
                        [(((ushort)local_28 & 0xfe) * 2 | (ushort)local_28 & 0xfe00) * 2] & 0x3ff)
                       != param_4)))) &&
                     ((ppVar1->model != 7 &&
                      ((iVar5 = is_in_full_workshop((T_object *)ppVar1), iVar5 == 0 &&
                       ((bVar9 || (iVar5 = has_active_order(ppVar1,6), iVar5 == 0)))))))))) {
            iVar5 = is_person_available(ppVar1);
            if ((bVar8) ||
               ((iVar6 = is_guarding_2(ppVar1), iVar6 == 0 &&
                ((iVar6 = is_preaching_in_base((T_building *)ppVar1), iVar6 == 0 || (bVar11)))))) {
              bVar2 = false;
            }
            else {
              bVar2 = true;
            }
            if ((bVar9) && (iVar6 = has_active_order(ppVar1,6), iVar6 != 0)) {
              bVar3 = true;
            }
            else {
              bVar3 = false;
            }
            if ((bVar7) && ((ppVar1->assignment & 0x804) != 0)) {
              bVar4 = true;
            }
            else {
              bVar4 = false;
            }
            iVar6 = was_sent_as_filler(ppVar1);
            if ((((iVar5 != 0) || (bVar2)) || (bVar3)) || ((bVar4 || (iVar6 != 0)))) {
              ppVar1->flags3 = ppVar1->flags3 & 0xfffffffe;
              return ppVar1;
            }
          }
        }
      }
      local_2c = local_2c + 1;
      if (6 < (int)local_2c) {
        return (T_person *)0x0;
      }
    } while( true );
  }
  if (param_5 != 1) {
    return (T_person *)0x0;
  }
  local_2c = 0;
  do {
    if (((bVar12) || (((local_2c != 2 && (local_2c != 3)) && ((local_2c != 4 && (local_2c != 5))))))
       && ((bVar10 || (local_2c != 5)))) {
      for (ppVar1 = *(T_person **)(param_1 + 0x881); ppVar1 != (T_person *)0x0;
          ppVar1 = (T_person *)ppVar1->next_in_list) {
        if (((((((ppVar1->assignment & 0x7000) >> 0xc == local_2c) &&
               (((bVar13 || (iVar5 = is_in_tower((T_object *)ppVar1), iVar5 == 0)) &&
                ((ppVar1->flags4 & 0x800) == 0)))) &&
              (iVar5 = is_needed_in_vehicle(ppVar1), iVar5 == 0)) &&
             (((bVar7 || ((ppVar1->assignment & 0x804) == 0)) &&
              ((param_2 == 0xffffffff || ((param_2 == ppVar1->model || (param_3 == ppVar1->model))))
              )))) && ((param_4 == 0xffffffff ||
                       (((ppVar1->flags2 & 0x800000) == 0 ||
                        (local_2e = CONCAT11((char)(ppVar1->y >> 8),(char)(ppVar1->x >> 8)),
                        ((&game_state.cells[0].building)
                         [((local_2e & 0xfe) * 2 | local_2e & 0xfe00) * 2] & 0x3ff) != param_4))))))
           && (((ppVar1->model != 7 && (iVar5 = is_in_full_workshop((T_object *)ppVar1), iVar5 == 0))
               && ((bVar9 || (iVar5 = has_active_order(ppVar1,6), iVar5 == 0)))))) {
          iVar5 = is_person_available(ppVar1);
          if ((bVar8) ||
             ((iVar6 = is_guarding_2(ppVar1), iVar6 == 0 &&
              ((iVar6 = is_preaching_in_base((T_building *)ppVar1), iVar6 == 0 || (bVar11)))))) {
            bVar2 = false;
          }
          else {
            bVar2 = true;
          }
          if (bVar9) {
            bVar3 = true;
            iVar6 = has_active_order(ppVar1,6);
            if (iVar6 == 0) goto LAB_004f8264;
          }
          else {
LAB_004f8264:
            bVar3 = false;
          }
          if ((bVar7) && ((ppVar1->assignment & 0x804) != 0)) {
            bVar4 = true;
          }
          else {
            bVar4 = false;
          }
          iVar6 = was_sent_as_filler(ppVar1);
          if ((((iVar5 != 0) || (bVar2)) || (bVar3)) || ((bVar4 || (iVar6 != 0)))) {
            local_34 = CONCAT11((char)(ppVar1->y >> 8),(char)(ppVar1->x >> 8)) & 0xfefe;
            local_30 = (byte)param_6;
            local_32 = (byte)local_34;
            iVar5 = (uint)local_32 - (uint)local_30;
            if (iVar5 < 0) {
              iVar5 = (uint)local_30 - (uint)local_32;
            }
            if (0x80 < iVar5) {
              iVar5 = 0x100 - iVar5;
            }
            bStack_31 = (byte)(local_34 >> 8);
            bStack_2f = (byte)((ushort)param_6 >> 8);
            iVar6 = (uint)bStack_31 - (uint)bStack_2f;
            if (iVar6 < 0) {
              iVar6 = (uint)bStack_2f - (uint)bStack_31;
            }
            if (0x80 < iVar6) {
              iVar6 = 0x100 - iVar6;
            }
            if ((iVar5 < 0x13) && (iVar6 < 0x13)) {
              ppVar1->flags3 = ppVar1->flags3 & 0xfffffffe;
              return ppVar1;
            }
            if (iVar5 + iVar6 < local_28) {
              local_28 = iVar5 + iVar6;
              local_1c = ppVar1;
            }
          }
        }
      }
    }
    local_2c = local_2c + 1;
    if (6 < (int)local_2c) {
      if (local_1c != (T_person *)0x0) {
        local_1c->flags3 = local_1c->flags3 & 0xfffffffe;
      }
      return local_1c;
    }
  } while( true );
}
