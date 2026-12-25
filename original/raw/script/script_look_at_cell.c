#include "../original.h"

// 004901e0
/* Command 1111: move the camera to a cell and angle */

void script_look_at_cell(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  byte bStack_7;
  short local_4;
  short local_2;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  bStack_7 = (byte)uVar3 & 0xfe;
  local_4 = (((byte)uVar2 & 0xfe) + 1) * 0x100;
  local_2 = (bStack_7 + 1) * 0x100;
  if ((PART(level_flags_1,3,1) & 1) == 0) {
    request_camera_focus(&local_4,uVar4,0);
  }
  return;
}
