#include "../original.h"

// 004de760
/* Set the copied tribe and the 63 turn countdown */

void start_spy_disguise(int param_1,char param_2)

{
  int iVar1;

  if (spy_disguise_delay < 0x40) {
    iVar1 = spy_disguise_delay;
    if (spy_disguise_delay < 0) {
      iVar1 = 0;
    }
  }
  else {
    iVar1 = 0x3f;
  }
  *(byte *)(param_1 + 0xb2) = *(byte *)(param_1 + 0xb2) & 0xc0 | (byte)iVar1;
  *(byte *)(param_1 + 0xb2) = param_2 << 6 | (byte)iVar1 & 0x3f;
  return;
}
