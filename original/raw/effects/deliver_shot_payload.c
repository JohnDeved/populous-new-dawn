#include "../original.h"

// 004bb290
/* Create the object a shot carries at its target and visit it at once */

T_object * deliver_shot_payload(int param_1)

{
  undefined4 uVar1;
  T_object *poVar2;
  byte unit_class;
  byte unit_type;
  byte tribe_index;

  poVar2 = (T_object *)0x0;
  unit_class = *(byte *)(param_1 + 0x7c);
  if (unit_class != 0) {
    if (*(char *)(param_1 + 0x7e) == '\0') {
      tribe_index = *(byte *)(param_1 + 0x2f);
      unit_type = *(byte *)(param_1 + 0x7d);
    }
    else {
      *(int *)creation_args_top = (int)*(short *)(param_1 + 0x80);
      *(int *)&creation_args_top->field_0x4 = (int)*(short *)(param_1 + 0x82);
      creation_args_top->unit_ptr = (T_object *)(int)*(short *)(param_1 + 0x84);
      *(int *)&creation_args_top->field_0xc = (int)*(short *)(param_1 + 0x86);
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      tribe_index = *(byte *)(param_1 + 0x2f);
      unit_type = *(byte *)(param_1 + 0x7d);
      unit_class = *(byte *)(param_1 + 0x7c);
    }
    poVar2 = create_object(unit_class,unit_type,tribe_index,(T_position *)(param_1 + 0x76));
    if (poVar2 != (T_object *)0x0) {
      uVar1 = *(undefined4 *)(param_1 + 0x57);
      poVar2->turn_x = (short)uVar1;
      poVar2->turn_y = (short)((uint)uVar1 >> 0x10);
      *(undefined2 *)&poVar2->field_0x5b = *(undefined2 *)(param_1 + 0x5b);
      step_effect(poVar2);
    }
  }
  return poVar2;
}
