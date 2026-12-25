#include "../original.h"

// 004508f0
/* Pick one of two standing points of a coast cell, with a game random number */

uint random_point_on_coast(undefined4 *param_1,int param_2,ushort param_3)

{
  byte bVar1;
  uint uVar2;
  ushort uVar3;
  uint uVar4;
  uint uVar5;
  bool bVar6;
  undefined2 local_a;
  undefined4 local_8;

  uVar5 = (uint)(*(byte *)(param_2 + 0xc) & 0xf);
  local_a = param_3 & 0xfffe;
  uVar3 = local_a;
  PART(local_a,1,1) = (byte)(local_a >> 8) & 0xfe;
  bVar6 = terrain_categories[uVar5].field_0x4 == '\x01';
  if (bVar6) {
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar4 >> 0xd;
    game_state.random = uVar2 | uVar4 * 0x80000;
    bVar1 = *(byte *)((uVar2 & 1) + uVar5 * 0xe + 0x5aa32a);
    local_8 = CONCAT22((ushort)PART(local_a,1,1) * 0x100 + (short)((int)(uint)bVar1 >> 3) * 0x40,
                       uVar3 * 0x100 + (bVar1 & 7) * 0x40);
    *param_1 = local_8;
  }
  return bVar6;
}
