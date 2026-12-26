#include "../original.h"

// 0047aac0
/* Turn the staged interface input into the local player's order packet */

void take_interface_order(void)

{
  bool bVar1;
  int iVar2;
  uint uVar3;

  bVar1 = false;
  if ((char)DAT_00895d97 == '\0') {
    return;
  }
  iVar2 = (int)player_tribe;
  if (temp_tribe_command_buffer[iVar2].command == 0x1c) {
    return;
  }
  if (temp_tribe_command_buffer[iVar2].command == 0xc) {
    return;
  }
  temp_tribe_command_buffer[iVar2].turn = 0;
  temp_tribe_command_buffer[iVar2].arg1 = 0;
  temp_tribe_command_buffer[iVar2].arg2 = 0;
  *(undefined2 *)&temp_tribe_command_buffer[iVar2].command = 0;
  temp_tribe_command_buffer[iVar2].field_0xe = 0;
  uVar3 = (uint)(byte)player_tribe;
  if ((session_flags & 0x800) != 0) {
    DAT_00895d8b = 0;
    DAT_00895d8f = 0;
    DAT_00895d93 = 0;
    DAT_00895d97 = 0;
    DAT_00895d99 = 0;
    return;
  }
  switch(DAT_00895d97 & 0xff) {
  case 0xc:
  case 0x1c:
    session_flags = session_flags | 0x800800;
    bVar1 = true;
    break;
  default:
    if (temp_tribe_command_buffer[uVar3].command != 0) break;
  case 0x23:
  case 0x25:
  case 0x2d:
  case 0x2e:
  case 0x2f:
  case 0x30:
  case 0x52:
    bVar1 = true;
  }
  if (bVar1) {
    temp_tribe_command_buffer[uVar3].command = (byte)DAT_00895d97;
    temp_tribe_command_buffer[uVar3].arg1 = DAT_00895d8f;
    temp_tribe_command_buffer[uVar3].arg2 = DAT_00895d93;
  }
  DAT_00895d99 = 0;
  DAT_00895d97 = 0;
  DAT_00895d93 = 0;
  DAT_00895d8f = 0;
  DAT_00895d8b = 0;
  return;
}
