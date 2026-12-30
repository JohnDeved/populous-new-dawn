#include "../original.h"

// 00431bb0
/* After reading a message: put the camera back, delete the tab if it is a read-once one */

void close_message(char param_1)

{
  uint uVar1;
  int iVar2;
  byte bStack_5;
  short place_4[2];

  iVar2 = (int)param_1;
  if (((messages[iVar2].flags & 0x400) != 0) && ((messages[iVar2].flags & 0x20) != 0)) {
    bStack_5 = (byte)(messages[iVar2].return_cell >> 8) & 0xfe;
    place_4[0] = ((messages[iVar2].return_cell & 0xfe) + 1) * 0x100;
    place_4[1] = (bStack_5 + 1) * 0x100;
    request_camera_focus
              (place_4,CONCAT22((short)((uint)(iVar2 * 5) >> 0x10),messages[iVar2].return_angle),0)
    ;
  }
  uVar1 = messages[iVar2].flags;
  if (((uVar1 & 1) != 0) && ((uVar1 & 0x200) != 0)) {
    messages[iVar2].flags = uVar1 | 8;
    messages[iVar2].flags = uVar1 | 10;
  }
  return;
}
