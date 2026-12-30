#include "../original.h"

// 004c2b00
/* Set the number of shots shown as gifts */

void set_gift_count(int param_1,int param_2,int param_3)

{
  byte *pbVar1;
  byte bVar2;

  if (0xf < param_3) {
    param_3 = 0xf;
  }
  pbVar1 = (byte *)(param_2 + 0x96071e + param_1 * 0x38);
  bVar2 = *pbVar1;
  *pbVar1 = bVar2 & 0xf;
  *pbVar1 = (char)param_3 << 4 | bVar2 & 0xf;
  return;
}
