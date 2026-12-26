#include "../original.h"

// 004e67b0
/* Start a task to man the own Tower near a cell with a given person model */

void request_tower_staffing(T_tribe *param_1,uint param_2,undefined1 param_3,undefined1 param_4)

{
  T_object *poVar1;
  int index;
  T_object *poVar2;
  ushort *puVar3;
  T_object *poVar4;
  int iVar5;
  undefined2 uStack_2;

  index = find_free_task(param_1);
  if (index != -1) {
    uStack_2 = CONCAT11(param_4,param_3);
    poVar2 = find_tower_near(param_1,uStack_2);
    if (poVar2 != (T_object *)0x0) {
      iVar5 = 0;
      if (unit_type_array_building[4].slots != 0) {
        puVar3 = (ushort *)&poVar2->field_0x86;
        do {
          poVar4 = (T_object *)0x0;
          if (((*puVar3 != 0) && (poVar1 = object_by_id[*puVar3], (poVar1->flags2 & 1) == 0)) &&
             (poVar1->class != 0)) {
            poVar4 = poVar1;
          }
          if (poVar4 != (T_object *)0x0) {
            if (poVar4->model == param_2) {
              return;
            }
            if (poVar4->model == 7) {
              return;
            }
          }
          puVar3 = puVar3 + 1;
          iVar5 = iVar5 + 1;
        } while (iVar5 < (int)(uint)unit_type_array_building[4].slots);
      }
      set_task(param_1,index,7,(uint)poVar2->id,param_2,0,0);
    }
  }
  return;
}
