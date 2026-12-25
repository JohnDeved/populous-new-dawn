#include "../original.h"

// 004e90e0
/* Put an object into the air when its ground is not walkable */

undefined4 fall_if_unsupported(int param_1)

{
  byte bVar1;
  int3 iVar2;
  int iVar3;
  bool bVar4;

  bVar1 = *(byte *)(param_1 + 0x30);
  if ((movement_types[bVar1].field_0x18 & 8) == 0) {
    iVar3 = (uint)*(byte *)(param_1 + 0x3e) + (uint)*(byte *)(param_1 + 0x40) * 0x100;
    iVar2 = (int3)(iVar3 >> 0xb);
    bVar4 = (*(byte *)(game_state.walk_map_pointer + (iVar3 >> 3)) & '\x01' << ((byte)iVar3 & 7)) ==
            0;
  }
  else {
    iVar3 = terrain_triangle_height_range(param_1 + 0x3d);
    bVar4 = *(short *)&movement_types[bVar1].field_0x10 < iVar3;
    iVar2 = (int3)((uint)iVar3 >> 8);
  }
  if (bVar4) {
    *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) | 0x80000;
  }
  return CONCAT31(iVar2,bVar4);
}
