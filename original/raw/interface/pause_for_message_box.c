#include "../original.h"

// 004af640
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Runs instead of a turn while the message box is open */

void pause_for_message_box(void)

{
  uint uVar1;
  int iVar2;
  byte *pbVar3;
  undefined1 local_c [12];

  if (((byte)session_flags & 2) == 0) {
    change_display_setting(10,(short)player_tribe,1);
    uVar1 = level_flags_1;
    if (in_input_callback == 0) {
      input_lock_owners = input_lock_owners | 0x10;
      input_lock_request = 0;
      level_flags_1 = level_flags_1 & 0xf7ffffff;
      if ((uVar1 & 0x10000000) == 0) {
        level_flags_1 = level_flags_1 | 0x10000000;
        do {
          iVar2 = next_input_event(local_c);
        } while (iVar2 != 0);
        pbVar3 = keys_held;
        for (iVar2 = 0x40; iVar2 != 0; iVar2 = iVar2 + -1) {
          pbVar3[0] = 0;
          pbVar3[1] = 0;
          pbVar3[2] = 0;
          pbVar3[3] = 0;
          pbVar3 = pbVar3 + 4;
        }
        pbVar3 = keys_down;
        for (iVar2 = 0x40; iVar2 != 0; iVar2 = iVar2 + -1) {
          pbVar3[0] = 0;
          pbVar3[1] = 0;
          pbVar3[2] = 0;
          pbVar3[3] = 0;
          pbVar3 = pbVar3 + 4;
        }
        pbVar3 = keys_up;
        for (iVar2 = 0x40; iVar2 != 0; iVar2 = iVar2 + -1) {
          pbVar3[0] = 0;
          pbVar3[1] = 0;
          pbVar3[2] = 0;
          pbVar3[3] = 0;
          pbVar3 = pbVar3 + 4;
        }
        global_data_3 = 0;
        _DAT_00984568 = 0;
        _DAT_00984564 = 0;
        DAT_0098456c = 0;
        DAT_00984574 = 0;
        _DAT_00984570 = 0;
        if (pointer_tool == 7) {
          clear_placement_preview();
          clear_guard_post_preview();
        }
        set_pointer_tool(0,game_state.tribes + player_tribe);
        held_input_flags = held_input_flags & 0xf3ff;
        DAT_0098e910 = 0;
        middle_drag = 0;
        return;
      }
    }
    else {
      input_lock_request = input_lock_request | 0x10;
      level_flags_1 = level_flags_1 | 0x8000000;
    }
  }
  return;
}
