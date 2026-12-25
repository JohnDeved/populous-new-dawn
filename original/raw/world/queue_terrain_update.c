#include "../original.h"

// 0044ddf0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Mark cells in a radius for a terrain update */

void queue_terrain_update(undefined4 param_1,undefined4 param_2,undefined4 param_3)

{
  int iVar1;
  byte bVar2;
  int iVar3;
  int iVar4;
  byte bStack_9;
  char local_8;
  char cStack_7;
  undefined2 local_6;

  local_8 = (char)param_1;
  cStack_7 = (char)((uint)param_1 >> 8);
  bVar2 = cStack_7 + (char)param_2 * -2;
  iVar1 = (short)param_2 * 2 + 1;
  for (iVar3 = iVar1; local_6 = CONCAT11(bVar2,local_8 + (char)param_2 * -2), iVar3 != 0;
      iVar3 = iVar3 + -1) {
    if (iVar1 != 0) {
      iVar4 = iVar1;
      do {
        _DAT_0068c6d0 = _DAT_0068c6d0 + 1;
        bStack_9 = (byte)(local_6 >> 8);
        if (*(char *)((int)update_landscape_block_array +
                     (bVar2 & 0xfffffffe) * 0x40 + (uint)((byte)local_6 >> 1)) == '\0') {
          marked_cells[level_land_counter_1] = local_6;
          *(undefined1 *)((int)land_conditional_array + level_land_counter_1) = (undefined1)param_3;
          level_land_counter_1 = level_land_counter_1 + 1;
          *(undefined1 *)
           ((int)update_landscape_block_array +
           (uint)((byte)local_6 >> 1) + (bStack_9 & 0xfffffffe) * 0x40) = 1;
        }
        else {
          _level_land_counter_2 = _level_land_counter_2 + 1;
        }
        if (level_land_counter_1 == 0x400) {
          process_terrain_updates();
        }
        local_6 = CONCAT11(bStack_9,(byte)local_6 + 2);
        iVar4 = iVar4 + -1;
      } while (iVar4 != 0);
    }
    bVar2 = PART(local_6,1,1) + 2;
  }
  if (((short)param_2 == 0x40) && (process_terrain_updates(), whole_map_second_pass == 0)) {
    whole_map_second_pass = 1;
    queue_terrain_update(param_1,param_2,param_3);
    whole_map_second_pass = 0;
  }
  return;
}
