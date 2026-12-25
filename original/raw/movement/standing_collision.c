#include "../original.h"

// 00518200
/* Test a point's cell for standing: 0 free, 1 building, 2 blocked, 3 steep, 4 water. */

undefined4 standing_collision(ushort *point,char allow_coast)

{
  byte bVar1;
  uint uVar2;
  uint *puVar3;
  byte bVar4;
  int iVar5;
  int iVar6;
  undefined1 local_b;
  byte local_a;
  byte bStack_9;
  ushort local_8;

  bVar4 = 0;
  local_b = 0;
  local_8 = CONCAT11((char)(point[1] >> 8),(char)(*point >> 8)) & 0xfefe;
  uVar2 = (local_8 & 0xfe) * 2 | local_8 & 0xfe00;
  puVar3 = &game_state.cells[0].flags + uVar2;
  if ((*puVar3 & 0x200) == 0) {
    if ((*puVar3 & 4) != 0) {
      return CONCAT31((int3)((uint)puVar3 >> 8),2);
    }
    bVar1 = (&game_state.cells[0].category)[uVar2 * 4];
    if (allow_coast == '\0') {
      bVar4 = terrain_categories[bVar1 & 0xf].kind & 1;
    }
    else if ((terrain_categories[bVar1 & 0xf].kind & 0x3d) != 0) {
      bVar4 = 1;
    }
    if (bVar4 == 0) {
      return 4;
    }
    bStack_9 = (byte)(local_8 >> 8);
    local_a = (byte)local_8;
    iVar5 = (uint)bStack_9 * 0x100 + (uint)local_a;
    puVar3 = (uint *)(iVar5 >> 3);
    if ((*(byte *)(game_state.walk_map_pointer + (int)puVar3) & '\x01' << ((byte)iVar5 & 7)) != 0) {
      iVar5 = (uint)(byte)(local_a + 1) + (uint)bStack_9 * 0x100;
      puVar3 = (uint *)(iVar5 >> 3);
      if ((*(byte *)(game_state.walk_map_pointer + (int)puVar3) & '\x01' << ((byte)iVar5 & 7)) != 0)
      {
        iVar6 = (uint)(byte)(bStack_9 + 1) * 0x100;
        iVar5 = (uint)local_a + iVar6;
        puVar3 = (uint *)(iVar5 >> 3);
        if ((*(byte *)(game_state.walk_map_pointer + (int)puVar3) & '\x01' << ((byte)iVar5 & 7)) !=
            0) {
          iVar6 = (uint)(byte)(local_a + 1) + iVar6;
          puVar3 = (uint *)(iVar6 >> 3);
          if ((*(byte *)(game_state.walk_map_pointer + (int)puVar3) & '\x01' << ((byte)iVar6 & 7))
              != 0) goto LAB_00518386;
        }
      }
    }
    return CONCAT31((int3)((uint)puVar3 >> 8),3);
  }
  local_b = 1;
LAB_00518386:
  return CONCAT31((int3)((uint)puVar3 >> 8),local_b);
}
