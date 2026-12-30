#include "../original.h"

// 004f6480
/* Buildings, plans without a T_building yet, and searching build tasks of one model */

int count_buildings_and_requests(T_tribe *tribe,uint param_2)

{
  T_building *pbVar1;
  T_object *poVar2;
  int iVar3;
  uint *puVar4;
  int iVar5;

  iVar3 = 0;
  for (pbVar1 = tribe->buildings; poVar2 = objects_active, pbVar1 != (T_building *)0x0;
      pbVar1 = (T_building *)pbVar1->next_in_list) {
    if (pbVar1->model == param_2) {
      iVar3 = iVar3 + 1;
    }
  }
  for (; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    if ((((poVar2->class == 9) && (tribe->index == poVar2->tribe)) &&
        ((byte)poVar2->field_0x9e == param_2)) && (*(short *)&poVar2->field_0x92 == 0)) {
      iVar3 = iVar3 + 1;
    }
  }
  puVar4 = &tribe->tasks[0].flags;
  iVar5 = 10;
  do {
    if ((((*puVar4 & 1) != 0) && (*(byte *)((int)puVar4 + 0x11) == 0)) &&
       ((puVar4[-3] == param_2 && (*(ushort *)(puVar4 + 1) < 3)))) {
      iVar3 = iVar3 + 1;
    }
    puVar4 = (uint *)((int)puVar4 + 0x52);
    iVar5 = iVar5 + -1;
  } while (iVar5 != 0);
  return iVar3;
}
