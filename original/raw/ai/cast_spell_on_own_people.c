#include "../original.h"

// 004f5070
/* Cast on the most crowded own cell near the Shaman */

undefined4 cast_spell_on_own_people(T_tribe *param_1,int param_2)

{
  sbyte sVar1;
  T_person *ppVar2;
  T_person *ppVar3;
  bool bVar4;
  ushort uVar5;
  ushort pos;
  int iVar6;
  int iVar7;
  undefined2 local_c;
  undefined2 local_a;
  int local_8;
  int local_4;

  ppVar2 = param_1->shaman;
  if (ppVar2 != (T_person *)0x0) {
    sVar1 = ppVar2->tribe;
    if ((game_state.tribes[sVar1].computer_flags & 0x40000) == 0) {
      bVar4 = true;
    }
    else {
      iVar6 = spell_stock_cap(param_2);
      bVar4 = true;
      if (iVar6 <= (int)(uint)*(byte *)(sVar1 * 0xc65 + 0x89d706 + param_2 * 4)) {
        bVar4 = false;
      }
    }
    if (bVar4) {
      local_4 = 0;
      PART(local_8,0,2) = CONCAT11((char)(ppVar2->y >> 8),(char)(ppVar2->x >> 8)) & 0xfefe;
      uVar5 = (ushort)local_8;
      local_8 = 5;
      pos = 5;
      PART(local_c,0,1) = (char)uVar5;
      PART(local_c,0,1) = (char)local_c + -4;
      PART(local_c,1,1) = (char)(uVar5 >> 8);
      local_c = CONCAT11(PART(local_c,1,1) + -4,(char)local_c);
      local_a = local_c;
      do {
        iVar6 = 5;
        do {
          iVar7 = 0;
          for (ppVar3 = (T_person *)
                        object_by_id
                        [(short)(&game_state.cells[0].first_object)
                                [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
              ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
            if ((ppVar3->class == 1) && (ppVar3->tribe == ppVar2->tribe)) {
              if (param_2 == 6) {
                if ((ppVar3 == ppVar2) || ((ppVar3->flags4 & 0x1000) != 0)) goto LAB_004f51b6;
                bVar4 = true;
              }
              else if (param_2 == 0x13) {
                if ((ppVar3 == ppVar2) || ((ppVar3->flags3 & 0x8000) != 0)) goto LAB_004f51b6;
                bVar4 = true;
              }
              else if (((param_2 != 0x14) || (ppVar3 == ppVar2)) ||
                      (bVar4 = true, (ppVar3->flags3 & 0x80000) != 0)) {
LAB_004f51b6:
                bVar4 = false;
              }
              if (bVar4) {
                iVar7 = iVar7 + 1;
              }
            }
          }
          if (local_4 < iVar7) {
            local_4 = iVar7;
            pos = local_a;
          }
          local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
          iVar6 = iVar6 + -1;
        } while (iVar6 != 0);
        local_8 = local_8 + -1;
        local_a = CONCAT11(PART(local_a,1,1) + '\x02',(char)local_c);
      } while (local_8 != 0);
      if (local_4 != 0) {
        cast_computer_spell(param_1,param_2,pos);
        return 1;
      }
    }
  }
  return 0;
}
