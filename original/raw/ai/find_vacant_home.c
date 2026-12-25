#include "../original.h"

// 004f8b30
/* Store a Hut with a free place in the task, and return the next phase */

undefined4 find_vacant_home(T_tribe *tribe,T_computer_task *task)

{
  byte bVar1;
  sbyte sVar2;
  T_building *pbVar3;
  int iVar4;
  T_building *pbVar5;
  undefined2 uStack_10;
  undefined2 uStack_e;
  T_building *local_c;
  T_building *local_8;
  int local_4;

  local_4 = 100;
  pbVar5 = (T_building *)0x0;
  pbVar3 = tribe->buildings;
  uStack_10 = 0;
  uStack_e = 0;
  local_c = (T_building *)0x0;
  local_8 = (T_building *)0x0;
  for (; pbVar3 != (T_building *)0x0; pbVar3 = (T_building *)pbVar3->next_in_list) {
    if (pbVar3->state == 2) {
      bVar1 = pbVar3->model;
      if ((((unit_type_array_building[bVar1].flags & 0x20) != 0) && (bVar1 != 4)) &&
         (sVar2 = pbVar3->inside, (int)sVar2 < (int)(uint)unit_type_array_building[bVar1].slots)) {
        iVar4 = cell_distance_squared
                          (CONCAT22(uStack_10,
                                    CONCAT11((char)(pbVar3->y >> 8),(char)(pbVar3->x >> 8))) &
                           0xfffffefe,(short)task->scratch);
        if ((iVar4 <= local_4) && (pbVar3->model != 3)) {
          pbVar5 = pbVar3;
          local_4 = iVar4;
        }
        local_8 = pbVar3;
        if (((iVar4 < 0x65) && (pbVar3->model != 3)) &&
           (local_c = pbVar3, (uint)unit_type_array_building[pbVar3->model].slots - (int)sVar2 == 1)
           ) {
          uStack_10 = SUB42(pbVar3,0);
          uStack_e = (undefined2)((uint)pbVar3 >> 0x10);
        }
      }
    }
  }
  if (CONCAT22(uStack_e,uStack_10) != 0) {
    *(undefined2 *)((int)&task->selected + 2) = *(undefined2 *)(CONCAT22(uStack_e,uStack_10) + 0x24)
    ;
    return 0xb;
  }
  if (pbVar5 != (T_building *)0x0) {
    *(ushort *)((int)&task->selected + 2) = pbVar5->id;
    return 0xb;
  }
  if (local_c == (T_building *)0x0) {
    if (local_8 == (T_building *)0x0) {
      return 2;
    }
    *(ushort *)((int)&task->selected + 2) = local_8->id;
    return 0xb;
  }
  *(ushort *)((int)&task->selected + 2) = local_c->id;
  return 0xb;
}
