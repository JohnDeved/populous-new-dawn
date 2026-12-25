#include "../original.h"

// 0047f480
/* Camera rotation from heading and pitch */

void set_player_transform_matrix(void)

{
  T_matrix3x3 *pmVar1;
  int iVar2;

  iVar2 = (int)player_tribe;
  pmVar1 = (T_matrix3x3 *)(game_state.tribes + iVar2);
  if (((((byte)game_state.game_flags & 2) != 0) && (game_state.armageddon != (T_object *)0x0)) &&
     ((game_state.armageddon)->field_0x88 != 0)) {
    turn_camera((uint)(byte)(game_state.armageddon)->field_0x88,0);
  }
  *(short *)&game_state.tribes[iVar2].field_0x2e = vconfig_struct_0088f004.pitch;
  game_state.tribes[iVar2].camera_scale = vconfig_struct_0088f004.scale;
  set_identity_matrix(pmVar1);
  rotate_basis(pmVar1,game_state.tribes[iVar2].camera_angle,'\x02');
  rotate_basis(pmVar1,-*(short *)&game_state.tribes[iVar2].field_0x2e,'\x01');
  return;
}
