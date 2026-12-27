#include "../original.h"

// 0044fbd0
/* Advance the animated model tiles (flames), one step per frame. Not ground tiles */

void step_animated_tiles(void)

{
  T_tile_animation *paVar1;
  byte bVar2;
  void *pvVar3;
  uint uVar4;

  paVar1 = tile_animations;
  bVar2 = tile_animations[0].flags;
  while ((bVar2 & 1) == 0) {
    if (paVar1->frame_count != 0) {
      bVar2 = paVar1->counter + 1;
      paVar1->counter = bVar2;
      if (paVar1->frame_count <= (char)bVar2) {
        paVar1->counter = 0;
      }
      uVar4 = (uint)paVar1->frames[(char)paVar1->counter];
      if (uVar4 == paVar1->tile) {
        pvVar3 = paVar1->bl320_sprite_ptr;
      }
      else {
        pvVar3 = (void *)bl320_sprite_pointers[uVar4];
      }
      bl320_sprite_pointers[paVar1->tile] = (uint)pvVar3;
      bl320_sprite_bank_2[paVar1->tile] = bl320_sprite_bank_1[uVar4];
    }
    bVar2 = paVar1[1].flags;
    paVar1 = paVar1 + 1;
  }
  return;
}
