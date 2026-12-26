#include "../original.h"

// 004ad9a0
void step_click_context(void)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  undefined2 uVar4;
  int iVar5;
  int iVar6;
  byte local_6;
  byte bStack_5;

  clear_rddata_chunk();
  entry_pressed = 0;
  if (pointer_tool == 0xc) {
    iVar5 = (int)player_tribe;
    if ((0 < (int)game_state.tribes[iVar5].commanded_count) ||
       (0 < (int)game_state.tribes[iVar5].selected_count)) {
      if (DAT_0089c6e8 != '\x02') {
        update_click_context
                  (CONCAT31((int3)((uint)(iVar5 * 0xc65) >> 8),'\x01' - (DAT_0089c6e8 == '\x04')));
        store_camera_position(&DAT_00895df6 + game_state.tribes[player_tribe].staged_count * 4);
      }
      if (DAT_0089c6e8 == '\0') {
        return;
      }
      if (DAT_0089c6e8 != '\x02') {
        return;
      }
      uVar4 = DAT_00895e94;
      load_level_flags = load_level_flags | 0x40000;
      if ((pointer_target_flags & 1) != 0) {
        iVar5 = game_state.tribes[player_tribe].staged_count * 0x10;
        bVar1 = order_types[click_choices[click_choice]].largest_extent;
        bVar2 = order_types[click_choices[click_choice]].smallest_extent;
        local_6 = (byte)DAT_00895e94;
        iVar6 = (uint)local_6 - (uint)target_cell_x;
        if (iVar6 < 0) {
          iVar6 = (uint)target_cell_x - (uint)local_6;
        }
        if (0x80 < iVar6) {
          iVar6 = 0x100 - iVar6;
        }
        staged_extents[iVar5] = (byte)iVar6;
        bStack_5 = (byte)((ushort)uVar4 >> 8);
        iVar6 = (uint)bStack_5 - (uint)target_cell_y;
        if (iVar6 < 0) {
          iVar6 = (uint)target_cell_y - (uint)bStack_5;
        }
        if (0x80 < iVar6) {
          iVar6 = 0x100 - iVar6;
        }
        staged_extents[iVar5 + 1] = (byte)iVar6;
        bVar3 = (char)staged_extents[iVar5] >> 7;
        staged_extents[iVar5] = (staged_extents[iVar5] ^ bVar3) - bVar3;
        bVar3 = (char)staged_extents[iVar5 + 1] >> 7;
        staged_extents[iVar5 + 1] = (staged_extents[iVar5 + 1] ^ bVar3) - bVar3;
        if ((int)(char)staged_extents[iVar5] < (int)(uint)bVar2) {
          staged_extents[iVar5] = bVar2;
        }
        if ((int)(uint)bVar1 < (int)(char)staged_extents[iVar5]) {
          staged_extents[iVar5] = bVar1;
        }
        if ((int)(char)staged_extents[iVar5 + 1] < (int)(uint)bVar2) {
          staged_extents[iVar5 + 1] = bVar2;
        }
        if ((int)(uint)bVar1 < (int)(char)staged_extents[iVar5 + 1]) {
          staged_extents[iVar5 + 1] = bVar1;
        }
        DAT_00895ebb = staged_extents[iVar5];
        DAT_00895ebc = staged_extents[iVar5 + 1];
      }
    }
  }
  return;
}
