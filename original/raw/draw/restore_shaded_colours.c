#include "../original.h"

// 004a3160
/* WARNING: Removing unreachable block (ram,0x004a31b1) */
/* WARNING: Removing unreachable block (ram,0x004a318e) */
/* WARNING: Removing unreachable block (ram,0x004a31d4) */
/* WARNING: Removing unreachable block (ram,0x004a31bb) */
/* WARNING: Removing unreachable block (ram,0x004a3198) */
/* WARNING: Removing unreachable block (ram,0x004a31de) */

void restore_shaded_colours(void)

{
  undefined *puVar1;
  int iVar2;
  int iVar3;
  uint *puVar4;

  if (DAT_0098df98 != '\0') {
    puVar4 = pal0_mem_2;
    iVar3 = 0x1c0;
    DAT_0098df98 = '\0';
    do {
      *(char *)((int)pal0_mem + iVar3) = (char)*puVar4;
      *(undefined *)((int)pal0_mem + iVar3 + 1) = *(undefined *)((int)puVar4 + 1);
      iVar2 = iVar3 + 2;
      puVar1 = (undefined *)((int)puVar4 + 2);
      puVar4 = puVar4 + 1;
      iVar3 = iVar3 + 4;
      *(undefined *)((int)pal0_mem + iVar2) = *puVar1;
    } while (puVar4 < &DAT_00899fcd);
  }
  return;
}
