#include "../original.h"

// 004f2ac0
/* Count people going to a school model or planned by training tasks, except one task slot */

int committed_training(T_tribe *tribe,uint param_2,int param_3)

{
  T_object *poVar1;
  T_person *ppVar2;
  int iVar3;
  int *piVar4;
  uint uVar5;
  T_order *poVar6;
  T_object *poVar7;
  int iVar8;

  iVar3 = 0;
  piVar4 = &tribe->tasks[0].target;
  iVar8 = 0;
  do {
    if ((((piVar4[3] & 1U) != 0) && (*(byte *)((int)piVar4 + 0x1d) == 6)) && (iVar8 != param_3)) {
      poVar7 = (T_object *)0x0;
      if ((((ushort)*piVar4 != 0) &&
          (poVar1 = object_by_id[(ushort)*piVar4], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar7 = poVar1;
      }
      if (((poVar7 != (T_object *)0x0) && (poVar7->class == 2)) && (poVar7->model == param_2)) {
        switch(*(ushort *)(piVar4 + 4)) {
        case 0:
        case 2:
          iVar3 = iVar3 + 5;
          break;
        case 3:
        case 4:
          iVar3 = iVar3 + *(int *)((int)piVar4 + -0x2a);
          break;
        case 5:
        case 6:
          iVar3 = iVar3 + *(int *)((int)piVar4 + -0x2e);
        }
      }
    }
    piVar4 = (int *)((int)piVar4 + 0x52);
    iVar8 = iVar8 + 1;
  } while (iVar8 < 10);
  for (ppVar2 = tribe->people; ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)ppVar2->next_in_list) {
    if ((ppVar2->state == 10) || (ppVar2->state == 0x21)) {
      poVar6 = (T_order *)0x0;
      uVar5 = (uint)ppVar2->immediate_order;
      if ((uVar5 != 0) || (uVar5 = (uint)ppVar2->orders[ppVar2->order_cursor], uVar5 != 0)) {
        poVar6 = game_state.orders + uVar5;
      }
      if (((poVar6 != (T_order *)0x0) && ((poVar6->flags & 1) == 0)) && (poVar6->command == 8)) {
        poVar7 = (T_object *)0x0;
        if (((ppVar2->target != 0) &&
            (poVar1 = object_by_id[ppVar2->target], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          poVar7 = poVar1;
        }
        if ((poVar7 != (T_object *)0x0) && (poVar7->model == param_2)) {
          iVar3 = iVar3 + 1;
        }
      }
    }
  }
  return iVar3;
}
