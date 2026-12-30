#include "../original.h"

// 004907f0
/* Command 1212: add an event that turns the camera to a cell */

void script_flyby_look_at(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  undefined2 local_4;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  local_4 = CONCAT11((char)uVar3,(char)uVar2);
  add_flyby_event(4,local_4,uVar4,uVar5,0);
  return;
}
