#include "../original.h"

// 00417310
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Copy the current view preset and refit the view window, land bounds, horizon and camera matrix */

void apply_view_preset(void)

{
  int iVar1;
  T_vconfig_struct *pvVar2;
  ushort uVar3;
  T_vconfig_struct *pvVar4;

  pvVar2 = vconfig_dat_mem + vconfig_index * 5 + (int)vconfig_index_start;
  pvVar4 = &vconfig_struct_0088f004;
  for (iVar1 = 0x17; iVar1 != 0; iVar1 = iVar1 + -1) {
    pvVar4->curvature = pvVar2->curvature;
    pvVar2 = (T_vconfig_struct *)&pvVar2->draw_diameter;
    pvVar4 = (T_vconfig_struct *)&pvVar4->draw_diameter;
  }
  *(short *)&pvVar4->curvature = (short)pvVar2->curvature;
  set_camera_zoom(vconfig_struct_0088f004.scale);
  uVar3 = _DAT_0089c6c3 & 0xff;
  if ((((byte)session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
    iVar1 = update_hud_width();
  }
  else {
    iVar1 = 0;
  }
  if (((int)((uint)uVar3 * 0x10) < (short)screen_width - iVar1) &&
     ((int)((uint)uVar3 * 0x10) < (int)(short)screen_height)) {
    vconfig_struct_0088f004.view_x = (short)iVar1 + uVar3 * 8;
    vconfig_struct_0088f004.view_width = (short)((short)screen_width - iVar1) + uVar3 * -0x10;
    vconfig_struct_0088f004.view_height = screen_height + uVar3 * -0x10;
    vconfig_struct_0088f004.view_y = uVar3 * 8;
    _DAT_0089c6c3 = uVar3;
  }
  if (vconfig_struct_0088f004.bounds_kind == 0) {
    round_land_bounds(vconfig_struct_0088f004.draw_diameter);
  }
  else if (vconfig_struct_0088f004.bounds_kind == 1) {
    tribe_ptr = game_state.tribes + player_tribe;
    set_vconfig_from_resolution(&vconfig_struct_0088f004);
    quad_land_bounds(&vconfig_struct_0088f004);
  }
  update_horizon();
  if (vconfig_struct_0088f004.scaled_sprites == 0) {
    level_flags_1 = level_flags_1 & 0xfffffeff;
    set_player_transform_matrix();
    return;
  }
  level_flags_1 = level_flags_1 | 0x100;
  set_player_transform_matrix();
  return;
}
