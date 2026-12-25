#include "../original.h"

// 00491240
/* Command 1178: place of the newest message */

void script_message_place(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  short sVar5;
  ushort local_8;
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
  local_8 = CONCAT11((char)uVar3,(byte)uVar2) & 0xfefe;
  local_4 = (((byte)uVar2 & 0xfe) + 1) * 0x100;
  sVar5 = (local_8 >> 8) + 1;
  local_2 = sVar5 * 0x100;
  if (((PART(level_flags_1,3,1) & 1) == 0) && (newest_message != -1)) {
    set_message_place(CONCAT11((char)sVar5,newest_message),&local_4,uVar4);
  }
  return;
}
