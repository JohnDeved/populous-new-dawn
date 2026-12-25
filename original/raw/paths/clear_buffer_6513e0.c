#include "../original.h"

// 00422fa0
/* Zero a buffer at 006513e0 at program start and level load */

void clear_buffer_6513e0(void)

{
  int iVar1;
  undefined4 *puVar2;

  puVar2 = &DAT_006513e0;
  for (iVar1 = 0x265b; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  *(undefined2 *)puVar2 = 0;
  return;
}
