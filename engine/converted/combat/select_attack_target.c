#include "../original.h"

// 0051c3c0
/* Return the chosen target of order 28, or search by the kind of person */

undefined2 select_attack_target(T_object *param_1,char *param_2,byte *param_3,byte param_4)

{
  T_object *poVar1;
  undefined2 uVar2;
  T_object *poVar3;

  uVar2 = 0;
  if (*param_2 == '\x1c') {
    poVar3 = (T_object *)0x0;
    if (((*(ushort *)(param_2 + 6) != 0) &&
        (poVar1 = object_by_id[*(ushort *)(param_2 + 6)], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar3 = poVar1;
    }
    if (poVar3 != (T_object *)0x0) {
      if (poVar3->class == 1) {
        if (((param_1->model != 4) || (poVar3->model == 4)) || ((param_2[1] & 0x40U) != 0)) {
          if ((*(short *)&poVar3->field_0x9d != 0) &&
             (object_by_id[*(short *)&poVar3->field_0x9d]->model != 9)) {
            *param_3 = 1;
            return *(undefined2 *)&poVar3->field_0x9d;
          }
          *param_3 = 2;
          return *(undefined2 *)(param_2 + 6);
        }
      }
      else {
        if (poVar3->class != 2) {
          *param_3 = 0;
          return 0;
        }
        *param_3 = 3;
        uVar2 = *(undefined2 *)(param_2 + 6);
      }
    }
    return uVar2;
  }
  if (param_1->model == 6) {
    uVar2 = select_firewarrior_target(param_1,param_2,param_3,param_4);
    return uVar2;
  }
  if (param_1->model != 4) {
    uVar2 = select_combat_target(param_1,param_2,param_3);
    return uVar2;
  }
  uVar2 = select_preacher_target(param_1,(int)param_2,param_3);
  return uVar2;
}
