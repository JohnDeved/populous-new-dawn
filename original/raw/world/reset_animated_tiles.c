#include "../original.h"

// 0044fc40
/* Reset the animated model tiles */

void reset_animated_tiles(void)

{
  sbyte sVar1;
  byte bVar2;
  uint uVar3;
  T_anibl0_struct *paVar4;

  uVar3 = 0x5aa0ec;
  do {
    *(byte *)(uVar3 + 0x13) = *(byte *)(uVar3 + 0x13) & 0xfe;
    uVar3 = uVar3 - 0x14;
  } while (0x5a9f1f < uVar3);
  sVar1 = anibl0_mem[0x17].frame_count;
  for (paVar4 = (T_anibl0_struct *)0x5aa0ec; (sVar1 == 0 && (anibl0_mem <= paVar4));
      paVar4 = paVar4 + -1) {
    paVar4->flags = paVar4->flags | 1;
    sVar1 = paVar4[-1].frame_count;
  }
  paVar4 = anibl0_mem;
  bVar2 = anibl0_mem[0].flags;
  while ((bVar2 & 1) == 0) {
    paVar4->bl320_sprite_ptr = (void *)bl320_sprite_pointers[paVar4->tile];
    paVar4->counter = 0;
    bVar2 = paVar4[1].flags;
    paVar4 = paVar4 + 1;
  }
  return;
}
