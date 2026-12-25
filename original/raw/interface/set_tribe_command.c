#include "../original.h"

// 00479cf0
/* Put a tribe command into the slot of this turn; dropped if the slot is used, except 0x23, 0x25,
   0x2d to 0x30, 0x52, 0x0c, 0x1c */

void set_tribe_command(byte tribe_num,ushort cmd,uint arg1,uint arg2)

{
  bool bVar1;
  uint uVar2;

  uVar2 = (uint)tribe_num;
  bVar1 = false;
  if ((session_flags & 0x800) != 0) {
    return;
  }
  switch(cmd) {
  case 0xc:
  case 0x1c:
    session_flags = session_flags | 0x800800;
    bVar1 = true;
    break;
  default:
    if (temp_tribe_command_buffer[uVar2].command != 0) break;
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
    temp_tribe_command_buffer[uVar2].command = (byte)cmd;
    temp_tribe_command_buffer[uVar2].arg1 = arg1;
    temp_tribe_command_buffer[uVar2].arg2 = arg2;
  }
  return;
}
