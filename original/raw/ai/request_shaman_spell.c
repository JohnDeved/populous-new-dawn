#include "../original.h"

// 004f6a10
/* Request shaman spell */

void request_shaman_spell(T_tribe *param_1,uint param_2,uint param_3,uint param_4)

{
  char cVar1;
  undefined3 extraout_var;
  int iVar2;

  cVar1 = spell_payment_type(param_2,(int)param_1->index);
  if ((CONCAT31(extraout_var,cVar1) == 3) || (spell_table[param_2].cost <= param_1->mana)) {
    iVar2 = count_tasks_of_type(param_1,0xe);
    if (iVar2 < 1) {
      iVar2 = find_free_task(param_1);
      if (iVar2 != -1) {
        set_task(param_1,iVar2,0xe,param_2,param_3,param_4,0);
      }
    }
  }
  return;
}
