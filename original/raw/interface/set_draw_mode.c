#include "../original.h"

// 0047a930
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Set whether the ground (0) or the globe (2) is drawn, with its backdrop and horizon */

void set_draw_mode(short new_state,byte param_2)

{
  draw_mode = new_state;
  if (new_state == 0) {
    _DAT_005d3d20 = 1;
    _DAT_005d3d24 = 0;
    DAT_0089ce32 = sky_clear_color;
    update_horizon();
    return;
  }
  if (new_state != 1) {
    if (new_state != 2) {
      update_horizon();
      return;
    }
    DAT_0089ce32 = DAT_0089c6f5;
    move_star_layers((int)&globe_tex_struct,(int)(short)game_state.tribes[player_tribe].camera_x,
                     (int)(short)game_state.tribes[player_tribe].camera_y,0,0,0x800);
    _DAT_005d3d20 = 0;
    _DAT_005d3d24 = 1;
    update_horizon();
    return;
  }
  DAT_0089ce32 = sky_clear_color;
  tribe_ptr = game_state.tribes + player_tribe;
  set_land_view(&vconfig_struct_0088f004);
  update_horizon();
  return;
}
