#include "../original.h"

// 00450f30
/* Queue the selection command for a kind of people and a task: 7d, 53, 54, 55, 48 or 72 hex by mode
    */

void select_people_of_kind(uint param_1,undefined4 param_2,int param_3,uint param_4)

{
  int iVar1;
  uint arg2;

  iVar1 = (int)player_tribe;
  if ((((((byte)game_state.game_flags & 0x20) == 0) && (draw_mode != 2)) && (world_view_step == 0))
     && ((pointer_tool != 9 && (pointer_tool != 0xf)))) {
    param_4 = param_3 << 0x10 | param_4;
    arg2 = CONCAT11((char)(game_state.tribes[iVar1].camera_y >> 8),
                    (char)(game_state.tribes[iVar1].camera_x >> 8)) & 0xfefe;
    if (param_1 < 6) {
                    /* WARNING: Switch is manually overridden */
      switch(param_1) {
      case 0:
        set_tribe_command(game_state.tribes[iVar1].index,0x7d,param_4,arg2);
        return;
      case 1:
        set_tribe_command(game_state.tribes[iVar1].index,0x53,param_4,arg2);
        return;
      case 2:
        set_tribe_command(game_state.tribes[iVar1].index,0x54,param_4,arg2);
        return;
      case 3:
        set_tribe_command(game_state.tribes[iVar1].index,0x55,param_4,arg2);
        return;
      case 4:
        set_tribe_command(game_state.tribes[iVar1].index,0x48,0,arg2);
        return;
      case 5:
        set_tribe_command(game_state.tribes[iVar1].index,0x72,param_4,arg2);
      }
    }
  }
  return;
}
