#include "../original.h"

// 004da0f0
/* Create a person and a burst of sparks (effect 9) */

T_object * create_person_with_burst(byte param_1,byte param_2,T_position *param_3,uint param_4)

{
  T_object *poVar1;

  *(int *)creation_args_top = (int)(short)param_3->x;
  *(int *)&creation_args_top->field_0x4 = (int)(short)param_3->y;
  creation_args_top->unit_ptr = (T_object *)(param_4 & 0xffff);
  *(undefined4 *)&creation_args_top->field_0xc = 0;
  *(undefined4 *)&creation_args_top->field_0x10 = 0;
  creation_args_top = creation_args_top + 1;
  has_creation_args = 1;
  poVar1 = create_object(1,param_1,param_2,param_3);
  create_object(7,9,param_2,param_3);
  return poVar1;
}
