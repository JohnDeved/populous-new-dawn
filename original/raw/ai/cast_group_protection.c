#include "../original.h"

// 004d1bb0
/* Attack: cast Invisibility and Shield on the own group */

void cast_group_protection(T_tribe *param_1,int param_2,undefined2 param_3)

{
  bool bVar1;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  T_person *person;
  int iVar5;
  undefined3 extraout_var;
  int iVar6;
  undefined3 extraout_var_00;
  int iVar7;
  undefined4 local_c;
  short local_4;
  short local_2;

  bVar1 = false;
  bVar2 = false;
  person = (T_person *)tribe_get_shaman(param_1);
  if (person == (T_person *)0x0) {
    *(undefined2 *)(param_2 + 0x42) = *(undefined2 *)(param_2 + 0x44);
    return;
  }
  while (!bVar2) {
    iVar5 = can_shaman_cast((T_object *)person);
    if ((iVar5 == 0) || ((*(byte *)(param_2 + 8) & 7) != 0)) break;
    iVar5 = next_protection_spell(param_2 + 0x1f);
    if (iVar5 == 0) {
      bVar1 = true;
      bVar2 = true;
    }
    else {
      cVar3 = spell_payment_type(iVar5,(int)param_1->index);
      if ((CONCAT31(extraout_var,cVar3) == 3) || (spell_table[iVar5].cost <= param_1->mana)) {
        iVar7 = cast_spell_on_own_people(param_1,iVar5);
        if (iVar7 == 0) {
          remove_attack_spell(param_2 + 0x1f,iVar5);
        }
        else {
          bVar1 = true;
          remove_attack_spell(param_2 + 0x1f,iVar5);
        }
      }
      else {
        remove_attack_spell(param_2 + 0x1f,iVar5);
      }
    }
    if (bVar1) break;
  }
  iVar5 = 0;
  if (bVar2) {
    iVar7 = 0xf4241;
    bVar1 = false;
    do {
      iVar6 = is_attack_spell(*(undefined1 *)(param_2 + 0x1f + iVar5));
      if (iVar6 != 0) {
        bVar1 = true;
        cVar3 = spell_payment_type((uint)*(byte *)(param_2 + 0x1f + iVar5),(int)param_1->index);
        iVar6 = 0;
        if (CONCAT31(extraout_var_00,cVar3) != 3) {
          iVar6 = spell_table[*(byte *)(param_2 + 0x1f + iVar5)].cost;
        }
        if (iVar6 <= iVar7) {
          iVar7 = iVar6;
        }
      }
      iVar5 = iVar5 + 1;
    } while (iVar5 < 3);
    if ((!bVar1) || (param_1->mana < iVar7)) {
      uVar4 = computer_base_cell(param_1);
      local_c = uVar4 & 0xfffffefe;
      local_4 = (ushort)(byte)local_c << 8;
      local_2 = (ushort)PART(local_c,1,1) << 8;
      order_walk_to(person,(uint *)&local_4);
      assign_person_to_task(person,0);
    }
    *(undefined2 *)(param_2 + 0x42) = param_3;
  }
  return;
}
