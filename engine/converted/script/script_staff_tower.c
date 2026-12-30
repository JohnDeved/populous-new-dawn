#include "../original.h"

// 004925e0
/* Command 1097: request a person of a given model for the Tower near a cell */

void script_staff_tower(T_tribe *tribe,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(tribe,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar3 = script_read_value(tribe,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar4 = script_read_value(tribe,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  request_tower_staffing(tribe,uVar2,uVar3,uVar4);
  return;
}
