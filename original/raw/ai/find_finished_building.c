#include "../original.h"

// 004f36d0
/* Find finished building */

ushort find_finished_building(T_tribe *tribe,uint param_2)

{
  ushort uVar1;
  T_building *pbVar2;

  uVar1 = 0;
  pbVar2 = tribe->buildings;
  if (pbVar2 != (T_building *)0x0) {
    while ((pbVar2->model != param_2 || (pbVar2->state != 2))) {
      pbVar2 = (T_building *)pbVar2->next_in_list;
      if (pbVar2 == (T_building *)0x0) {
        return uVar1;
      }
    }
    uVar1 = pbVar2->id;
  }
  return uVar1;
}
