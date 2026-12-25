#include "../original.h"

// 00419810
/* Store the Shaman's cell centre as the tribe's start point and mark the reincarnation site */

void set_shaman_start_point(T_tribe *tribe)

{
  ushort *puVar1;
  T_person *ppVar2;
  ushort uVar3;
  uint uVar4;
  undefined4 uVar5;

  puVar1 = &tribe->start_x;
  tribe->start_x = 0;
  tribe->start_y = 0;
  tribe->start_height = 0;
  ppVar2 = tribe->shaman;
  uVar5 = 0;
  if (ppVar2 != (T_person *)0x0) {
    uVar3 = ppVar2->y;
    tribe->start_x = ppVar2->x;
    tribe->start_y = uVar3;
    tribe->start_height = ppVar2->height;
    uVar4 = CONCAT22((short)((uint)&ppVar2->x >> 0x10),*puVar1) & 0xfffffe00;
    *puVar1 = (short)uVar4 + 0x100;
    uVar4 = CONCAT22((short)(uVar4 >> 0x10),tribe->start_y) & 0xfffffe00;
    uVar3 = (short)uVar4 + 0x100;
    uVar5 = CONCAT22((short)(uVar4 >> 0x10),uVar3);
    tribe->start_y = uVar3;
  }
  mark_reincarnation_site(puVar1,CONCAT31((int3)((uint)uVar5 >> 8),tribe->index),1);
  return;
}
