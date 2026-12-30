#include "../original.h"

// 00430e60
/* Store a message's target cell and angle, and the present camera view to return to */

void set_message_place(char param_1,undefined2 *param_2,ushort param_3)

{
  int iVar1;
  ushort local_2;

  iVar1 = (int)param_1;
  if ((message_kinds[(char)messages[iVar1].kind].flags & 0x40) != 0) {
    messages[iVar1].flags = messages[iVar1].flags | 0x20;
    local_2 = CONCAT11((char)(game_state.tribes[player_tribe].camera_y >> 8),
                       (char)(game_state.tribes[player_tribe].camera_x >> 8)) & 0xfefe;
    messages[iVar1].return_cell = local_2;
    messages[iVar1].return_angle = game_state.tribes[player_tribe].camera_angle;
    local_2 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8)) & 0xfefe;
    messages[iVar1].target_cell = local_2;
    messages[iVar1].target_angle = param_3;
  }
  return;
}
