#include "../original.h"

// 004627f0
/* Test task type switch, limit and free slots. It does not allocate */

undefined4 can_start_task(T_tribe *param_1,uint param_2,undefined4 param_3)

{
  byte bVar1;
  int iVar2;
  int iVar3;
  uint *puVar4;
  uint *puVar5;

  if ((param_1->task_types_allowed & 1 << ((byte)param_2 & 0x1f)) == 0) {
    return 0;
  }
  switch(param_2) {
  case 0:
    iVar2 = count_available_people(param_1);
    iVar3 = builders_wanted(param_1,param_3);
    if (iVar3 <= iVar2) {
      return 1;
    }
    break;
  case 1:
    iVar3 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar2 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == 1)) {
        iVar3 = iVar3 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
    if (iVar3 < 2) {
      return 1;
    }
    break;
  case 2:
    iVar2 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar3 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == 2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 3:
    iVar2 = 0;
    puVar4 = &param_1->tasks[0].flags;
    iVar3 = 10;
    puVar5 = puVar4;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      iVar3 = 0;
      iVar2 = 10;
      do {
        if ((*puVar4 & 1) != 0) {
          iVar3 = iVar3 + 1;
        }
        puVar4 = (uint *)((int)puVar4 + 0x52);
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
      if (4 < 10 - iVar3) {
        return 1;
      }
    }
    break;
  case 4:
    iVar3 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar2 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar3 = iVar3 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
    if (iVar3 < 1) {
      return 1;
    }
    break;
  case 5:
    iVar2 = 0;
    puVar4 = &param_1->tasks[0].flags;
    iVar3 = 10;
    puVar5 = puVar4;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      iVar3 = 0;
      iVar2 = 10;
      do {
        if ((*puVar4 & 1) != 0) {
          iVar3 = iVar3 + 1;
        }
        puVar4 = (uint *)((int)puVar4 + 0x52);
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
      if (4 < 10 - iVar3) {
        return 1;
      }
    }
    break;
  case 6:
    return 1;
  case 7:
    iVar2 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar3 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 8:
    iVar3 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar2 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar3 = iVar3 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
    if (iVar3 < (int)(uint)game_state.computer_attributes[param_1->index][0xf]) {
      return 1;
    }
    break;
  case 9:
    iVar2 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar3 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 0xb:
    iVar2 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar3 = 10;
    puVar4 = puVar5;
    do {
      if (((*puVar4 & 1) != 0) && (*(byte *)((int)puVar4 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar4 = (uint *)((int)puVar4 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if ((iVar2 < 1) && (0 < (short)param_1->people_by_model[4])) {
      iVar3 = 0;
      iVar2 = 10;
      do {
        if ((*puVar5 & 1) != 0) {
          iVar3 = iVar3 + 1;
        }
        puVar5 = (uint *)((int)puVar5 + 0x52);
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
      if (4 < 10 - iVar3) {
        return 1;
      }
    }
    break;
  case 0xd:
    iVar3 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar2 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar3 = iVar3 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
    if ((iVar3 < (int)(uint)game_state.computer_attributes[param_1->index][0x17]) &&
       (0 < (short)param_1->people_by_model[5])) {
      return 1;
    }
    break;
  case 0xe:
    iVar2 = 0;
    puVar5 = &param_1->tasks[0].flags;
    iVar3 = 10;
    do {
      if (((*puVar5 & 1) != 0) && (*(byte *)((int)puVar5 + 0x11) == param_2)) {
        iVar2 = iVar2 + 1;
      }
      puVar5 = (uint *)((int)puVar5 + 0x52);
      iVar3 = iVar3 + -1;
    } while (iVar3 != 0);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 0xf:
    iVar2 = count_tasks_of_type(param_1,param_2);
    if ((iVar2 < 1) &&
       ((0 < (short)param_1->people_by_model[6] || (0 < (short)param_1->people_by_model[3])))) {
      iVar3 = 0;
      puVar5 = &param_1->tasks[0].flags;
      iVar2 = 10;
      do {
        if ((*puVar5 & 1) != 0) {
          iVar3 = iVar3 + 1;
        }
        puVar5 = (uint *)((int)puVar5 + 0x52);
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
      if (4 < 10 - iVar3) {
        return 1;
      }
    }
    break;
  case 0x10:
    iVar2 = count_tasks_of_type(param_1,param_2);
    if (iVar2 < 1) {
      iVar3 = 0;
      puVar5 = &param_1->tasks[0].flags;
      iVar2 = 10;
      do {
        if ((*puVar5 & 1) != 0) {
          iVar3 = iVar3 + 1;
        }
        puVar5 = (uint *)((int)puVar5 + 0x52);
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
      if (4 < 10 - iVar3) {
        return 1;
      }
    }
    break;
  case 0x11:
    iVar2 = count_tasks_of_type(param_1,param_2);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 0x12:
    iVar2 = count_tasks_of_type(param_1,param_2);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 0x13:
    iVar2 = count_tasks_of_type(param_1,param_2);
    if (iVar2 < 1) {
      return 1;
    }
    break;
  case 0x14:
    bVar1 = game_state.computer_attributes[param_1->index][0x19];
    iVar2 = count_tasks_of_type(param_1,param_2);
    if (iVar2 < (int)(uint)bVar1) {
      return 1;
    }
  }
  return 0;
}
