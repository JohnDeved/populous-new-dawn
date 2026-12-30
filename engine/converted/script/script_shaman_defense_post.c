#include "../original.h"

// 00492c30
/* Set or clear the Shaman's defence post */

void script_shaman_defense_post(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_2;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if (uVar1 == 0x3fe) {
    param_1->task_types_allowed = param_1->task_types_allowed | 0x400;
  }
  else if (uVar1 == 0x3ff) {
    param_1->task_types_allowed = param_1->task_types_allowed & 0xfffffbff;
  }
  param_2->code_position = param_2->code_position + 1;
  if ((param_1->task_types_allowed & 0x400) == 0) {
    param_1->computer_flags = param_1->computer_flags & 0xfffffeff;
    return;
  }
  local_2 = CONCAT11((char)uVar4,(char)uVar3);
  param_1->computer_flags = param_1->computer_flags | 0x100;
  param_1->shaman_post_cell = local_2;
  return;
}
