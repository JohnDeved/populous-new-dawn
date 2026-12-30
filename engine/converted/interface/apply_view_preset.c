#include "../original.h"

// 00417310
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Copy the current view preset and refit the view window, land bounds, horizon and camera matrix */

void apply_view_preset(void)

{
  int iVar1;
  T_view_settings *pvVar2;
  ushort uVar3;
  T_view_settings *pvVar4;

  pvVar2 = vconfig_dat_mem + vconfig_index * 5 + (int)vconfig_index_start;
  pvVar4 = &current_view;
  for (iVar1 = 0x17; iVar1 != 0; iVar1 = iVar1 + -1) {
    pvVar4->curvature = pvVar2->curvature;
    pvVar2 = (T_view_settings *)&pvVar2->draw_diameter;
    pvVar4 = (T_view_settings *)&pvVar4->draw_diameter;
  }
  *(short *)&pvVar4->curvature = (short)pvVar2->curvature;
  set_camera_zoom(current_view.scale);
  uVar3 = _DAT_0089c6c3 & 0xff;
  if ((((byte)session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
    iVar1 = update_hud_width();
  }
  else {
    iVar1 = 0;
  }
  if (((int)((uint)uVar3 * 0x10) < (short)screen_width - iVar1) &&
     ((int)((uint)uVar3 * 0x10) < (int)(short)screen_height)) {
    current_view.view_x = (short)iVar1 + uVar3 * 8;
    current_view.view_width = (short)((short)screen_width - iVar1) + uVar3 * -0x10;
    current_view.view_height = screen_height + uVar3 * -0x10;
    current_view.view_y = uVar3 * 8;
    _DAT_0089c6c3 = uVar3;
  }
  if (current_view.bounds_kind == 0) {
    round_land_bounds(current_view.draw_diameter);
  }
  else if (current_view.bounds_kind == 1) {
    tribe_ptr = game_state.tribes + player_tribe;
    set_vconfig_from_resolution(&current_view);
    quad_land_bounds(&current_view);
  }
  update_horizon();
  if (current_view.scaled_sprites == 0) {
    level_flags_1 = level_flags_1 & 0xfffffeff;
    set_player_transform_matrix();
    return;
  }
  level_flags_1 = level_flags_1 | 0x100;
  set_player_transform_matrix();
  return;
}
