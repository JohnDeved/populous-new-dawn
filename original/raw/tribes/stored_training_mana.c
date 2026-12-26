#include "../original.h"

// 0041ae60
/* Sum of the mana stored in a tribe's training buildings */

int stored_training_mana(T_tribe *tribe)

{
  T_building *pbVar1;
  int iVar2;

  iVar2 = 0;
  for (pbVar1 = tribe->buildings; pbVar1 != (T_building *)0x0;
      pbVar1 = (T_building *)pbVar1->next_in_list) {
    if ((unit_type_array_building[pbVar1->model].flags & 1) != 0) {
      iVar2 = iVar2 + (uint)pbVar1->stored_mana;
    }
  }
  return iVar2;
}
