#include "../original.h"

// 004424b0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Move and turn the camera by the keys held, then let the speed fade */

void step_camera_input(byte param_1)

{
  int iVar1;
  int iVar2;

  session_flags = session_flags & 0xffffbfff;
  if ((param_1 & 0x3f) != 0) {
    if ((param_1 & 0x30) != 0) {
      start_camera_spin(0);
      set_follow_camera_mode(0,0,0);
      DAT_0089ce35 = 0;
      if ((int)frames_last_second < 0x14) {
        DAT_008926c7 = 0x20;
      }
      else {
        DAT_008926c7 = (short)(0x280 / (longlong)(int)frames_last_second);
      }
      if ((param_1 & 0x20) == 0) {
        DAT_008926c7 = -DAT_008926c7;
      }
    }
    if ((param_1 & 3) != 0) {
      PART(game_state,838940,1) = 0;
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      cancel_flyby();
      session_flags = session_flags | 0x4000;
      camera_glides = 0;
      if ((param_1 & 0x40) == 0) {
        if ((int)frames_last_second < 0x14) {
          DAT_008926c9 = 0x180;
        }
        else {
          DAT_008926c9 = (short)(0x1e00 / (longlong)(int)frames_last_second);
        }
      }
      else if ((int)frames_last_second < 0x14) {
        DAT_008926c9 = 0x600;
      }
      else {
        DAT_008926c9 = (short)(0x1e00 / (longlong)(int)frames_last_second) << 2;
      }
      if ((param_1 & 1) == 0) {
        DAT_008926c9 = -DAT_008926c9;
      }
      pan_globe(0,(int)DAT_008926c9);
    }
    if ((param_1 & 0xc) != 0) {
      PART(game_state,838940,1) = 0;
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      cancel_flyby();
      session_flags = session_flags | 0x4000;
      camera_glides = 0;
      if ((param_1 & 0x40) == 0) {
        if ((int)frames_last_second < 0x14) {
          DAT_008926cb = 0x180;
        }
        else {
          DAT_008926cb = (short)(0x1e00 / (longlong)(int)frames_last_second);
        }
      }
      else if ((int)frames_last_second < 0x14) {
        DAT_008926cb = 0x600;
      }
      else {
        DAT_008926cb = (short)(0x1e00 / (longlong)(int)frames_last_second) << 2;
      }
      if ((param_1 & 4) == 0) {
        DAT_008926cb = -DAT_008926cb;
      }
      pan_globe(-(int)DAT_008926cb,0);
    }
  }
  iVar1 = scroll_speed * 8 + 0x78;
  if (iVar1 < 0) {
    iVar1 = 0;
  }
  if (0xff < iVar1) {
    iVar1 = 0xff;
  }
  if (DAT_008926c7 != 0) {
    iVar2 = (int)DAT_008926c7;
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      iVar2 = (int)(iVar2 * DAT_0089c6a9 + (iVar2 * DAT_0089c6a9 >> 0x1f & 0xffU)) >> 8;
    }
    game_state.tribes[player_tribe].camera_angle =
         game_state.tribes[player_tribe].camera_angle + (short)iVar2 & 0x7ff;
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    if ((PART(level_flags_2,1,1) & 4) == 0) {
      DAT_008926c7 = 0;
    }
    else {
      DAT_008926c7 = (short)(iVar2 * iVar1 + (iVar2 * iVar1 >> 0x1f & 0xffU) >> 8);
    }
  }
  if (DAT_008926c9 != 0) {
    iVar2 = (int)DAT_008926c9;
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      iVar2 = (int)(DAT_0089c6a9 * iVar2 + (DAT_0089c6a9 * iVar2 >> 0x1f & 0xffU)) >> 8;
    }
    move_by_angle((T_position *)&game_state.tribes[player_tribe].camera_x,
                  game_state.tribes[player_tribe].camera_angle,(short)iVar2);
    if ((PART(level_flags_2,1,1) & 4) == 0) {
      DAT_008926c9 = 0;
    }
    else {
      DAT_008926c9 = (short)(iVar2 * iVar1 + (iVar2 * iVar1 >> 0x1f & 0xffU) >> 8);
    }
  }
  if (DAT_008926cb != 0) {
    iVar2 = (int)DAT_008926cb;
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      iVar2 = (int)(DAT_0089c6a9 * iVar2 + (DAT_0089c6a9 * iVar2 >> 0x1f & 0xffU)) >> 8;
    }
    move_by_angle((T_position *)&game_state.tribes[player_tribe].camera_x,
                  game_state.tribes[player_tribe].camera_angle - 0x200 & 0x7ff,(short)iVar2);
    if ((PART(level_flags_2,1,1) & 4) != 0) {
      DAT_008926cb = (short)(iVar2 * iVar1 + (iVar2 * iVar1 >> 0x1f & 0xffU) >> 8);
      return;
    }
    DAT_008926cb = 0;
  }
  return;
}
