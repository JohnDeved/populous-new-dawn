#include "../original.h"

// 004f5240
/* First building of one model in a tribe's list */

T_building * find_building_of_model(T_tribe *tribe,uint model)

{
  T_building *pbVar1;
  T_building *pbVar2;

  pbVar2 = (T_building *)0x0;
  pbVar1 = tribe->buildings;
  while ((pbVar1 != (T_building *)0x0 && (pbVar2 == (T_building *)0x0))) {
    if (pbVar1->model == model) {
      pbVar2 = pbVar1;
    }
    pbVar1 = (T_building *)pbVar1->next_in_list;
  }
  return pbVar2;
}
