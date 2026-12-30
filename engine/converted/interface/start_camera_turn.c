#include "../original.h"

// 00417aa0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void start_camera_turn(short param_1)

{
  ushort from;
  short sVar1;
  short sVar2;
  int iVar3;

  transition_pictures = (byte)((int)(frames_last_second * 3 + ((int)(frames_last_second * 3) >> 0x1f & 3U))
                       >> 2) & 0xfe;
  if ((char)transition_pictures < '\b') {
    transition_pictures = 8;
  }
  if (' ' < (char)transition_pictures) {
    transition_pictures = 0x20;
  }
  iVar3 = (int)(char)transition_pictures;
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    iVar3 = (iVar3 << 8) / DAT_0089c6a9;
  }
  _DAT_0089c6c5 = game_state.tribes[player_tribe].camera_angle;
  DAT_0089ce35 = (undefined1)iVar3;
  DAT_0089c6c7 = param_1;
  from = game_state.tribes[player_tribe].camera_angle;
  sVar1 = turn_direction(param_1,from);
  sVar2 = angle_distance(param_1,from);
  DAT_0089c6c9 = (short)((int)(short)(sVar1 * sVar2) / iVar3);
  return;
}
