#include "../original.h"

// 00417510
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* View fields approach the target using integer divisions each frame */

void step_view_transition(void)

{
  int iVar1;
  int iVar2;
  ushort uVar3;
  int iVar4;
  T_vconfig_struct *pvVar5;
  T_vconfig_struct *pvVar6;

  if (view_change_left != '\0') {
    transition_pictures = (byte)((int)(frames_last_second * 3 +
                               ((int)(frames_last_second * 3) >> 0x1f & 3U)) >> 2) & 0xfe;
    if ((char)transition_pictures < '\b') {
      transition_pictures = 8;
    }
    if (' ' < (char)transition_pictures) {
      transition_pictures = 0x20;
    }
    if ((level_flags_1 & 0x100000) != 0) {
      transition_pictures = (byte)(((int)(char)transition_pictures << 8) / DAT_0089c6a9);
    }
    iVar2 = vconfig_index * 5 + (int)vconfig_index_start;
    iVar4 = (int)(char)transition_pictures;
    if (view_change_left == iVar4) {
      uVar3 = _DAT_0089c6c3 & 0xff;
      if (((session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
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
      PART(vconfig_struct_0088f004.corners,0,4) = *(undefined4 *)vconfig_dat_mem[iVar2].corners;
      PART(vconfig_struct_0088f004.corners,4,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 2);
      PART(vconfig_struct_0088f004.corners,8,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 4);
      PART(vconfig_struct_0088f004.corners,12,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 6);
      PART(vconfig_struct_0088f004,85,1) = 0;
      if ((DAT_0088f0bf == '\0') && (vconfig_dat_mem[iVar2].scaled_sprites == 0)) {
        vconfig_struct_0088f004.scaled_sprites = 0;
      }
      else {
        vconfig_struct_0088f004.scaled_sprites = 1;
      }
      if (vconfig_struct_0088f004.scaled_sprites == 0) {
        level_flags_1 = level_flags_1 & 0xfffffeff;
      }
      else {
        level_flags_1 = level_flags_1 | 0x100;
      }
      vconfig_struct_0088f004.draw_diameter = 0x32;
    }
    vconfig_struct_0088f004.bounds_kind = 0;
    if ('\x01' < view_change_left) {
      vconfig_struct_0088f004.curvature =
           vconfig_struct_0088f004.curvature +
           (vconfig_dat_mem[iVar2].curvature - vconfig_struct_0088f004.curvature) /
           (view_change_left + -1);
      vconfig_struct_0088f004.scale =
           vconfig_struct_0088f004.scale +
           (vconfig_dat_mem[iVar2].scale - vconfig_struct_0088f004.scale) / (view_change_left + -1);
      vconfig_struct_0088f004.pitch =
           vconfig_struct_0088f004.pitch +
           (short)(((int)vconfig_dat_mem[iVar2].pitch - (int)vconfig_struct_0088f004.pitch) /
                  (view_change_left + -1));
      vconfig_struct_0088f004.perspective_shift =
           vconfig_struct_0088f004.perspective_shift +
           (vconfig_dat_mem[iVar2].perspective_shift - vconfig_struct_0088f004.perspective_shift) /
           (view_change_left + -1);
      vconfig_struct_0088f004.depth_offset =
           vconfig_struct_0088f004.depth_offset +
           (vconfig_dat_mem[iVar2].depth_offset - vconfig_struct_0088f004.depth_offset) /
           (view_change_left + -1);
      vconfig_struct_0088f004.sprite_reference_scale =
           vconfig_struct_0088f004.sprite_reference_scale +
           (vconfig_dat_mem[iVar2].sprite_reference_scale -
           vconfig_struct_0088f004.sprite_reference_scale) / (view_change_left + -1);
      vconfig_struct_0088f004.sprite_enlargement =
           vconfig_struct_0088f004.sprite_enlargement +
           (short)(((int)(short)vconfig_dat_mem[iVar2].sprite_enlargement -
                   (int)(short)vconfig_struct_0088f004.sprite_enlargement) / (view_change_left + -1));
      vconfig_struct_0088f004.horizon_row =
           vconfig_struct_0088f004.horizon_row +
           (short)(((int)vconfig_dat_mem[iVar2].horizon_row -
                   (int)vconfig_struct_0088f004.horizon_row) / (view_change_left + -1));
    }
    if ((int)view_change_left <= iVar4 + -1) {
      vconfig_struct_0088f004.centre_offset_x =
           vconfig_struct_0088f004.centre_offset_x +
           (short)(((int)vconfig_dat_mem[iVar2].centre_offset_x -
                   (int)vconfig_struct_0088f004.centre_offset_x) / (int)view_change_left);
      vconfig_struct_0088f004.centre_offset_y =
           vconfig_struct_0088f004.centre_offset_y +
           (short)(((int)vconfig_dat_mem[iVar2].centre_offset_y -
                   (int)vconfig_struct_0088f004.centre_offset_y) / (int)view_change_left);
    }
    set_camera_zoom(vconfig_struct_0088f004.scale);
    update_horizon();
    round_land_bounds(vconfig_struct_0088f004.draw_diameter);
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    view_change_left = view_change_left + -1;
    if (view_change_left == '\0') {
      session_flags = session_flags & 0xffefffff;
      pvVar5 = vconfig_dat_mem + vconfig_index * 5 + (int)vconfig_index_start;
      pvVar6 = &vconfig_struct_0088f004;
      for (iVar2 = 0x17; iVar2 != 0; iVar2 = iVar2 + -1) {
        pvVar6->curvature = pvVar5->curvature;
        pvVar5 = (T_vconfig_struct *)&pvVar5->draw_diameter;
        pvVar6 = (T_vconfig_struct *)&pvVar6->draw_diameter;
      }
      *(short *)&pvVar6->curvature = (short)pvVar5->curvature;
      set_camera_zoom(vconfig_struct_0088f004.scale);
      uVar3 = _DAT_0089c6c3 & 0xff;
      if (((session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
        iVar2 = update_hud_width();
      }
      else {
        iVar2 = 0;
      }
      if (((int)((uint)uVar3 * 0x10) < (short)screen_width - iVar2) &&
         ((int)((uint)uVar3 * 0x10) < (int)(short)screen_height)) {
        vconfig_struct_0088f004.view_x = (short)iVar2 + uVar3 * 8;
        vconfig_struct_0088f004.view_width = (short)((short)screen_width - iVar2) + uVar3 * -0x10;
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
      }
      else {
        level_flags_1 = level_flags_1 | 0x100;
      }
      set_player_transform_matrix();
    }
  }
  return;
}
