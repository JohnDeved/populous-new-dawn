#include "../original.h"

// 0041ad70
/* Count charging and paused spells and find the most expensive charging one */

void count_charging_spells(char param_1,int *param_2,int *param_3,int *param_4)

{
  char cVar1;
  byte bVar2;
  int iVar3;
  undefined3 extraout_var;
  int spell_type;
  int iVar4;
  int *piVar5;
  T_spell_type *psVar6;
  int local_14;
  int local_10;
  int local_c;
  int local_8;

  local_10 = 0;
  spell_type = 1;
  piVar5 = &spell_table[1].cost;
  psVar6 = spell_table;
  local_c = 0;
  local_8 = 0;
  local_14 = 0;
  do {
    psVar6 = psVar6 + 1;
    if ((psVar6->kind != 0) &&
       (iVar4 = (int)param_1,
       (game_state.profiles[iVar4].spells & 1 << ((byte)spell_type & 0x1f)) != 0)) {
      cVar1 = spell_can_charge(spell_type);
      if (cVar1 != '\0') {
        iVar3 = spell_stock_cap(spell_type);
        bVar2 = get_spell_stock(iVar4,spell_type);
        if (CONCAT31(extraout_var,bVar2) < iVar3) {
          iVar4 = spell_is_unpaused(iVar4,spell_type);
          if (iVar4 == 0) {
            local_c = local_c + 1;
          }
          else {
            local_10 = local_10 + 1;
            if (local_14 < *piVar5) {
              local_14 = *piVar5;
              local_8 = spell_type;
            }
          }
        }
      }
    }
    piVar5 = (int *)((int)piVar5 + 0x3e);
    spell_type = spell_type + 1;
  } while (piVar5 < (int *)((int)&spell_table[0x15].cost + 1));
  if (param_2 != (int *)0x0) {
    *param_2 = local_10;
  }
  if (param_3 != (int *)0x0) {
    *param_3 = local_c;
  }
  if (param_4 != (int *)0x0) {
    *param_4 = local_8;
  }
  return;
}
