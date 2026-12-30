#include "../original.h"

// 004d5650
/* Map position of a resting place, from its cell, slot and circle size. */

void resting_slot_position(ushort *slot,short *point)

{
  byte bVar1;
  ushort uVar2;
  short sVar3;
  short sVar4;
  short *psVar5;
  undefined4 local_4;

  local_4 = *slot & 0xfffffffe;
  uVar2 = (ushort)local_4;
  PART(local_4,1,1) = (byte)(local_4 >> 8) & 0xfe;
  sVar4 = ((uVar2 & 0xff) + 1) * 0x100;
  sVar3 = (PART(local_4,1,1) + 1) * 0x100;
  *point = sVar4;
  point[1] = sVar3;
  bVar1 = (byte)slot[1];
  psVar5 = resting_circles[6];
  if ((bVar1 & 0xf0) != 0) {
    local_4 = (uint)(bVar1 >> 4);
    psVar5 = resting_circles[local_4];
  }
  *point = psVar5[(bVar1 & 0xf) * 2] + sVar4;
  point[1] = psVar5[(uint)((byte)slot[1] & 0xf) * 2 + 1] + sVar3;
  return;
}
