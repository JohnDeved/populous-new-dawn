#include "../original.h"

// 0043d960
/* Test for a land cell without building whose four quarters are walkable */

undefined4 guard_cell_valid(undefined2 *param_1)

{
  uint uVar1;
  uint *puVar2;
  int iVar3;
  int iVar4;
  undefined1 local_b;
  byte local_a;
  byte bStack_9;
  ushort local_8;

  local_b = 0;
  local_8 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8)) & 0xfefe;
  uVar1 = (local_8 & 0xfe) * 2 | local_8 & 0xfe00;
  puVar2 = &game_state.cells[0].flags + uVar1;
  if (((*puVar2 & 0x604) == 0) &&
     (puVar2 = (uint *)(uint)((&game_state.cells[0].category)[uVar1 * 4] & 0xf),
     (terrain_categories[(int)puVar2].kind & 1) != 0)) {
    bStack_9 = (byte)(local_8 >> 8);
    local_a = (byte)local_8;
    iVar3 = (uint)bStack_9 * 0x100 + (uint)local_a;
    puVar2 = (uint *)(iVar3 >> 3);
    if ((*(byte *)(game_state.walk_map_pointer + (int)puVar2) & '\x01' << ((byte)iVar3 & 7)) != 0) {
      iVar3 = (uint)(byte)(local_a + 1) + (uint)bStack_9 * 0x100;
      puVar2 = (uint *)(iVar3 >> 3);
      if ((*(byte *)(game_state.walk_map_pointer + (int)puVar2) & '\x01' << ((byte)iVar3 & 7)) != 0)
      {
        iVar4 = (uint)(byte)(bStack_9 + 1) * 0x100;
        iVar3 = (uint)local_a + iVar4;
        puVar2 = (uint *)(iVar3 >> 3);
        if ((*(byte *)(game_state.walk_map_pointer + (int)puVar2) & '\x01' << ((byte)iVar3 & 7)) !=
            0) {
          iVar4 = (uint)(byte)(local_a + 1) + iVar4;
          puVar2 = (uint *)(iVar4 >> 3);
          if ((*(byte *)(game_state.walk_map_pointer + (int)puVar2) & '\x01' << ((byte)iVar4 & 7))
              != 0) {
            local_b = 1;
          }
        }
      }
    }
  }
  return CONCAT31((int3)((uint)puVar2 >> 8),local_b);
}
