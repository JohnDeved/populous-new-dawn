#include "../original.h"

// 004f2c10
/* First object of a model in a target list */

T_object * find_target_of_model(ushort *param_1,uint param_2)

{
  T_object *poVar1;
  T_object *poVar2;
  int iVar3;

  iVar3 = 0;
  while( true ) {
    poVar2 = (T_object *)0x0;
    if (((*param_1 != 0) && (poVar1 = object_by_id[*param_1], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar2 = poVar1;
    }
    if ((poVar2 != (T_object *)0x0) && (poVar2->model == param_2)) break;
    param_1 = param_1 + 2;
    iVar3 = iVar3 + 1;
    if (9 < iVar3) {
      return (T_object *)0x0;
    }
  }
  return poVar2;
}
