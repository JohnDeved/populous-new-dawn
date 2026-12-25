#include "../original.h"

// 00451080
/* Queue the selection command for people in boats or balloons: 81, 7f or 80 hex by mode */

void select_people_in_vehicles(int param_1,undefined4 param_2,int param_3,uint param_4)

{
  ushort uVar1;
  ushort cmd;
  int iVar2;

  iVar2 = (int)player_tribe;
  if ((((((byte)game_state.game_flags & 0x20) == 0) && (draw_mode != 2)) && (world_view_step == 0))
     && ((pointer_tool != 9 && (pointer_tool != 0xf)))) {
    uVar1 = CONCAT11((char)(game_state.tribes[iVar2].camera_y >> 8),
                     (char)(game_state.tribes[iVar2].camera_x >> 8));
    cmd = uVar1 & 0xfefe;
    if (param_1 == 0) {
      cmd = 0x81;
    }
    else if (param_1 == 4) {
      cmd = 0x7f;
    }
    else if (param_1 == 5) {
      cmd = 0x80;
    }
    set_tribe_command(game_state.tribes[iVar2].index,cmd,param_3 << 0x10 | param_4,
                      (uVar1 & 0xfffe) & 0xfeff);
  }
  return;
}
