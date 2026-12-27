#include "../original.h"

// 004a2920
void set_pal0_mem_2(void)

{
  int iVar1;
  uint *puVar2;
  uint *puVar3;

  pal0_mem_2_size = 0x10;
  puVar2 = pal0_mem + 0x70;
  puVar3 = pal0_mem_2;
  for (iVar1 = 0x10; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar3 = *puVar2;
    puVar2 = puVar2 + 1;
    puVar3 = puVar3 + 1;
  }
  return;
}
