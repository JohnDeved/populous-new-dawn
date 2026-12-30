#include "../original.h"

// 004908e0
/* Command 1213: add an event that shows the tooltip of an object in a cell */

void script_flyby_tooltip(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  undefined2 local_8;
  undefined1 local_4;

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
  if (uVar4 == 0) {
    uVar4 = 1;
  }
  else if (uVar4 == 1) {
    uVar4 = 2;
  }
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  local_4 = (undefined1)uVar3;
  param_2->code_position = param_2->code_position + 1;
  local_8 = CONCAT11(local_4,(char)uVar2);
  add_flyby_event(5,local_8,uVar5,uVar6,uVar4);
  return;
}
