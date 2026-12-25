#include "../original.h"

// 0047f480
/* Camera rotation from heading and pitch */

void set_player_transform_matrix(void)

{
  T_tribe *tribe;
  T_matrix3x3 *rotation;

  tribe = game_state.tribes + player_tribe;
  rotation = (T_matrix3x3 *)tribe;
  if ((((game_state.game_flags & 2) != 0) && (game_state.armageddon != (T_object *)0x0)) &&
     ((game_state.armageddon)->field_0x88 != 0)) {
    turn_camera((uint)(game_state.armageddon)->field_0x88,0);
  }
  *(short *)&tribe->field_0x2e = vconfig_struct_0088f004.pitch;
  tribe->camera_scale = vconfig_struct_0088f004.scale;
  set_identity_matrix(rotation);
  rotate_basis(rotation,tribe->camera_angle,'\x02');
  rotate_basis(rotation,-*(short *)&tribe->field_0x2e,'\x01');
  return;
}
