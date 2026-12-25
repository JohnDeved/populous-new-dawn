#include "../original.h"

// 004af1c0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Release some owners of the input lock; clear all input when none remains */

void unlock_input(uint param_1)

{
  bool bVar1;
  uint uVar2;
  int iVar3;
  byte *pbVar4;
  undefined1 local_c [12];

  uVar2 = level_flags_1;
  if (in_input_callback == 0) {
    bVar1 = true;
    input_lock_request = 0;
    level_flags_1 = level_flags_1 & 0xfbffffff;
    input_lock_owners = input_lock_owners & ~param_1;
    if (((param_1 & 1) == 0) && (input_lock_owners != 0)) {
      bVar1 = false;
    }
    if (bVar1) {
      input_lock_owners = 0;
      if ((uVar2 & 0x10000000) != 0) {
        level_flags_1 = uVar2 & 0xcbffffff;
        do {
          iVar3 = next_input_event(local_c);
        } while (iVar3 != 0);
        pbVar4 = keys_held;
        for (iVar3 = 0x40; iVar3 != 0; iVar3 = iVar3 + -1) {
          pbVar4[0] = 0;
          pbVar4[1] = 0;
          pbVar4[2] = 0;
          pbVar4[3] = 0;
          pbVar4 = pbVar4 + 4;
        }
        pbVar4 = keys_down;
        for (iVar3 = 0x40; iVar3 != 0; iVar3 = iVar3 + -1) {
          pbVar4[0] = 0;
          pbVar4[1] = 0;
          pbVar4[2] = 0;
          pbVar4[3] = 0;
          pbVar4 = pbVar4 + 4;
        }
        pbVar4 = keys_up;
        for (iVar3 = 0x40; iVar3 != 0; iVar3 = iVar3 + -1) {
          pbVar4[0] = 0;
          pbVar4[1] = 0;
          pbVar4[2] = 0;
          pbVar4[3] = 0;
          pbVar4 = pbVar4 + 4;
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
      }
      iVar3 = (int)player_tribe;
      if ((0 < (int)game_state.tribes[iVar3].commanded_count) ||
         (0 < (int)game_state.tribes[iVar3].selected_count)) {
        set_pointer_tool(0xc,game_state.tribes + iVar3);
        return;
      }
    }
  }
  else {
    level_flags_1 = level_flags_1 | 0x4000000;
    input_lock_request = input_lock_request | param_1;
  }
  return;
}
