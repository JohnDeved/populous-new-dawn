#include "../original.h"

// 00498370
/* Set every cell to height 100 */

void set_flat_land(void)

{
  int iVar1;
  int iVar2;

  iVar1 = 0x8a03e4;
  iVar2 = 0x4000;
  do {
    *(undefined2 *)(iVar1 + 4) = 100;
    iVar1 = iVar1 + 0x10;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  queue_terrain_update(0,0x40,1);
  return;
}
