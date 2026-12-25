#include "../original.h"

// 00491040
/* Command 1177: message that jumps to a place */

void script_message_at(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  byte bStack_7;
  short local_4;
  short local_2;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  bStack_7 = (byte)uVar5 & 0xfe;
  local_4 = (((byte)uVar4 & 0xfe) + 1) * 0x100;
  local_2 = (bStack_7 + 1) * 0x100;
  if ((PART(level_flags_1,3,1) & 1) != 0) {
    return;
  }
  uVar1 = script_message_texts[uVar3];
  add_message(3);
  if (newest_message == -1) {
    return;
  }
  set_message_text(newest_message,uVar1);
  if (newest_message == -1) {
LAB_004911ba:
    if (newest_message != -1) {
      messages[newest_message].flags = messages[newest_message].flags | 0x1000;
      goto LAB_004911d8;
    }
  }
  else {
    set_message_place(newest_message,&local_4,uVar6);
    if (newest_message != -1) {
      set_message_lifetime(newest_message,3000);
      goto LAB_004911ba;
    }
LAB_004911d8:
    if (newest_message == -1) goto LAB_00491214;
    messages[newest_message].flags = messages[newest_message].flags | 0x2000;
  }
  if (newest_message == -1) {
    return;
  }
  messages[newest_message].flags = messages[newest_message].flags | 0x200;
LAB_00491214:
  if (newest_message != -1) {
    messages[newest_message].flags = messages[newest_message].flags | 0x400;
  }
  return;
}
