#include "../original.h"

// 00492920
/* Command 1085: store the ground height at a marker in a variable */

void script_marker_height(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  ushort *puVar4;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar4 = puVar2 + 1;
  param_2->code_position = puVar4;
  uVar1 = *puVar4;
  param_2->code_position = puVar2 + 2;
  param_2->variables[param_2->field_base[uVar1].value] =
       (int)(&game_state.cells[0].height)
            [((level_header.markers[uVar3] & 0xfe) * 2 | level_header.markers[uVar3] & 0xfe00) * 2];
  return;
}
