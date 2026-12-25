#include "../original.h"

// 004af440
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Open the message box with a text and its buttons, and lock input */

void show_message_box(byte param_1,short param_2)

{
  uint uVar1;
  int iVar2;
  byte *pbVar3;
  undefined1 auStack_c [12];

  DAT_0089d171 = (char)((int)frames_last_second / 5);
  if (DAT_0089d171 < '\x04') {
    DAT_0089d171 = '\x04';
  }
  if ('\x10' < DAT_0089d171) {
    DAT_0089d171 = '\x10';
  }
  clear_mouse_buttons();
  cancel_pointer_tool();
  pbVar3 = &message_box_state;
  for (iVar2 = 0x1c; iVar2 != 0; iVar2 = iVar2 + -1) {
    pbVar3[0] = 0;
    pbVar3[1] = 0;
    pbVar3[2] = 0;
    pbVar3[3] = 0;
    pbVar3 = pbVar3 + 4;
  }
  pbVar3[0] = 0;
  pbVar3[1] = 0;
  message_box_text = param_2;
  message_box_mode = param_1;
  DAT_0089bb87 = 0;
  message_box_state = 2;
  message_box_tab = -1;
  if (param_1 == 1) {
    message_box_buttons = 3;
    DAT_0089bbf0 = 1;
    DAT_0089bbf1 = 2;
  }
  else if (param_1 == 2) {
    message_box_buttons = 2;
    DAT_0089bbf0 = 3;
  }
  else {
    message_box_buttons = 1;
  }
  DAT_0089bbef = 0;
  lay_out_message_box();
  uVar1 = level_flags_1;
  if ((level_flags_1 & 0x10000000) != 0) {
    DAT_0089bb85 = 1;
  }
  if (in_input_callback == 0) {
    input_lock_owners = input_lock_owners | 0x10;
    input_lock_request = 0;
    level_flags_1 = level_flags_1 & 0xf7ffffff;
    if ((uVar1 & 0x10000000) == 0) {
      level_flags_1 = level_flags_1 | 0x10000000;
      do {
        iVar2 = next_input_event(auStack_c);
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
  return;
}
