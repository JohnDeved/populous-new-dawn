#include "../original.h"

// 0041d4b0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Enter or leave the world view without animation */

void set_world_view_at_once(char param_1)

{
  ushort *puVar1;
  int iVar2;

  if (((world_view_step == 0) && (DAT_005fe420 == 0)) && (DAT_0089ce34 == '\0')) {
    if (param_1 == '\0') {
      DAT_005fe404 = 0x100;
      start_level_music();
      vconfig_index_start = DAT_0089c6eb;
      release_globe_drag((int)&globe_tex_struct);
      set_draw_mode(0,player_tribe * 'e' - 0x38);
      game_state.tribes[player_tribe].camera_angle = (ushort)DAT_005fe42c;
      iVar2 = vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].scale;
    }
    else {
      DAT_005fe404 = 0;
      _DAT_005fe438 = GetTickCount();
      stop_music();
      stop_all_sounds(1);
      DAT_0089c6eb = vconfig_index_start;
      DAT_0089ce35 = 0;
      vconfig_index_start = '\x04';
      puVar1 = &game_state.tribes[player_tribe].camera_angle;
      DAT_005fe42c = (int)(short)*puVar1;
      *puVar1 = 0;
      cancel_pointer_tool();
      set_draw_mode(2,player_tribe * 'e' - 0x38);
      iVar2 = (int)vconfig_index;
      *(undefined2 *)&game_state.tribes[player_tribe].field_0x34 = 0x100;
      iVar2 = vconfig_dat_mem[iVar2 * 5 + 4].scale;
    }
    set_camera_zoom(iVar2);
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    apply_view_preset();
    world_view_step = 0;
    DAT_005fe420 = 0;
    DAT_005fe400 = DAT_005fe404;
    DAT_0059bc0c = DAT_005fe404;
  }
  return;
}
