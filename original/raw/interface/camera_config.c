#include "../original.h"

// 0041c700
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Interpolate the flyby zoom configuration */

void camera_config(int param_1,int param_2)

{
  int iVar1;
  int iVar2;
  T_vconfig_struct *pvVar3;
  ushort uVar4;
  int iVar5;
  T_vconfig_struct *pvVar6;

  if (param_1 != 0) {
    iVar2 = param_1;
    if (param_1 < 0) {
      iVar2 = -param_1;
    }
    iVar1 = (int)vconfig_index;
    iVar5 = 2;
    if (param_1 < 1) {
      iVar5 = 3;
    }
    iVar5 = iVar5 + iVar1 * 5;
    if ((vconfig_dat_mem[iVar1 * 5].scaled_sprites == 0) &&
       (vconfig_dat_mem[iVar5].scaled_sprites == 0)) {
      vconfig_struct_0088f004.scaled_sprites = 0;
    }
    else {
      vconfig_struct_0088f004.scaled_sprites = 1;
    }
    vconfig_struct_0088f004.draw_diameter = 0x32;
    if ((param_2 == param_1) || (param_1 + param_2 == 0)) {
      vconfig_struct_0088f004.draw_diameter = vconfig_dat_mem[iVar5].draw_diameter;
    }
    if (vconfig_struct_0088f004.scaled_sprites == 0) {
      level_flags_1 = level_flags_1 & 0xfffffeff;
    }
    else {
      level_flags_1 = level_flags_1 | 0x100;
    }
    vconfig_struct_0088f004.curvature =
         ((vconfig_dat_mem[iVar5].curvature - vconfig_dat_mem[iVar1 * 5].curvature) * iVar2) /
         param_2 + vconfig_dat_mem[iVar1 * 5].curvature;
    vconfig_struct_0088f004.scale =
         ((vconfig_dat_mem[iVar5].scale - vconfig_dat_mem[iVar1 * 5].scale) * iVar2) / param_2 +
         vconfig_dat_mem[iVar1 * 5].scale;
    vconfig_struct_0088f004.pitch =
         (short)((((int)vconfig_dat_mem[iVar5].pitch - (int)vconfig_dat_mem[iVar1 * 5].pitch) *
                 iVar2) / param_2) + vconfig_dat_mem[iVar1 * 5].pitch;
    vconfig_struct_0088f004.centre_offset_y =
         (short)((((int)vconfig_dat_mem[iVar5].centre_offset_y -
                  (int)vconfig_dat_mem[iVar1 * 5].centre_offset_y) * iVar2) / param_2) +
         vconfig_dat_mem[iVar1 * 5].centre_offset_y;
    vconfig_struct_0088f004.horizon_row =
         (short)((((int)vconfig_dat_mem[iVar5].horizon_row -
                  (int)vconfig_dat_mem[iVar1 * 5].horizon_row) * iVar2) / param_2) +
         vconfig_dat_mem[iVar1 * 5].horizon_row;
    update_horizon();
    vconfig_struct_0088f004.bounds_kind = 0;
    round_land_bounds(vconfig_struct_0088f004.draw_diameter);
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    return;
  }
  vconfig_index_start = 0;
  pvVar3 = vconfig_dat_mem + vconfig_index * 5;
  pvVar6 = &vconfig_struct_0088f004;
  for (iVar2 = 0x17; iVar2 != 0; iVar2 = iVar2 + -1) {
    pvVar6->curvature = pvVar3->curvature;
    pvVar3 = (T_vconfig_struct *)&pvVar3->draw_diameter;
    pvVar6 = (T_vconfig_struct *)&pvVar6->draw_diameter;
  }
  *(short *)&pvVar6->curvature = (short)pvVar3->curvature;
  set_camera_zoom(vconfig_struct_0088f004.scale);
  uVar4 = _DAT_0089c6c3 & 0xff;
  if ((((byte)session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
    iVar2 = update_hud_width();
  }
  else {
    iVar2 = 0;
  }
  if (((int)((uint)uVar4 * 0x10) < (short)screen_width - iVar2) &&
     ((int)((uint)uVar4 * 0x10) < (int)(short)screen_height)) {
    vconfig_struct_0088f004.view_x = (short)iVar2 + uVar4 * 8;
    vconfig_struct_0088f004.view_width = (short)((short)screen_width - iVar2) + uVar4 * -0x10;
    vconfig_struct_0088f004.view_height = screen_height + uVar4 * -0x10;
    vconfig_struct_0088f004.view_y = uVar4 * 8;
    _DAT_0089c6c3 = uVar4;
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
