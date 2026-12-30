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
  T_view_settings *pvVar5;
  T_view_settings *pvVar6;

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
        current_view.view_x = (short)iVar1 + uVar3 * 8;
        current_view.view_width = (short)((short)screen_width - iVar1) + uVar3 * -0x10;
        current_view.view_height = screen_height + uVar3 * -0x10;
        current_view.view_y = uVar3 * 8;
        _DAT_0089c6c3 = uVar3;
      }
      PART(current_view.corners,0,4) = *(undefined4 *)vconfig_dat_mem[iVar2].corners;
      PART(current_view.corners,4,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 2);
      PART(current_view.corners,8,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 4);
      PART(current_view.corners,12,4) = *(undefined4 *)(vconfig_dat_mem[iVar2].corners + 6);
      PART(current_view,85,1) = 0;
      if ((DAT_0088f0bf == '\0') && (vconfig_dat_mem[iVar2].scaled_sprites == 0)) {
        current_view.scaled_sprites = 0;
      }
      else {
        current_view.scaled_sprites = 1;
      }
      if (current_view.scaled_sprites == 0) {
        level_flags_1 = level_flags_1 & 0xfffffeff;
      }
      else {
        level_flags_1 = level_flags_1 | 0x100;
      }
      current_view.draw_diameter = 0x32;
    }
    current_view.bounds_kind = 0;
    if ('\x01' < view_change_left) {
      current_view.curvature =
           current_view.curvature +
           (vconfig_dat_mem[iVar2].curvature - current_view.curvature) /
           (view_change_left + -1);
      current_view.scale =
           current_view.scale +
           (vconfig_dat_mem[iVar2].scale - current_view.scale) / (view_change_left + -1);
      current_view.pitch =
           current_view.pitch +
           (short)(((int)vconfig_dat_mem[iVar2].pitch - (int)current_view.pitch) /
                  (view_change_left + -1));
      current_view.perspective_shift =
           current_view.perspective_shift +
           (vconfig_dat_mem[iVar2].perspective_shift - current_view.perspective_shift) /
           (view_change_left + -1);
      current_view.depth_offset =
           current_view.depth_offset +
           (vconfig_dat_mem[iVar2].depth_offset - current_view.depth_offset) /
           (view_change_left + -1);
      current_view.sprite_reference_scale =
           current_view.sprite_reference_scale +
           (vconfig_dat_mem[iVar2].sprite_reference_scale -
           current_view.sprite_reference_scale) / (view_change_left + -1);
      current_view.sprite_enlargement =
           current_view.sprite_enlargement +
           (short)(((int)(short)vconfig_dat_mem[iVar2].sprite_enlargement -
                   (int)(short)current_view.sprite_enlargement) / (view_change_left + -1));
      current_view.horizon_row =
           current_view.horizon_row +
           (short)(((int)vconfig_dat_mem[iVar2].horizon_row -
                   (int)current_view.horizon_row) / (view_change_left + -1));
    }
    if ((int)view_change_left <= iVar4 + -1) {
      current_view.centre_offset_x =
           current_view.centre_offset_x +
           (short)(((int)vconfig_dat_mem[iVar2].centre_offset_x -
                   (int)current_view.centre_offset_x) / (int)view_change_left);
      current_view.centre_offset_y =
           current_view.centre_offset_y +
           (short)(((int)vconfig_dat_mem[iVar2].centre_offset_y -
                   (int)current_view.centre_offset_y) / (int)view_change_left);
    }
    set_camera_zoom(current_view.scale);
    update_horizon();
    round_land_bounds(current_view.draw_diameter);
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    view_change_left = view_change_left + -1;
    if (view_change_left == '\0') {
      session_flags = session_flags & 0xffefffff;
      pvVar5 = vconfig_dat_mem + vconfig_index * 5 + (int)vconfig_index_start;
      pvVar6 = &current_view;
      for (iVar2 = 0x17; iVar2 != 0; iVar2 = iVar2 + -1) {
        pvVar6->curvature = pvVar5->curvature;
        pvVar5 = (T_view_settings *)&pvVar5->draw_diameter;
        pvVar6 = (T_view_settings *)&pvVar6->draw_diameter;
      }
      *(short *)&pvVar6->curvature = (short)pvVar5->curvature;
      set_camera_zoom(current_view.scale);
      uVar3 = _DAT_0089c6c3 & 0xff;
      if (((session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
        iVar2 = update_hud_width();
      }
      else {
        iVar2 = 0;
      }
      if (((int)((uint)uVar3 * 0x10) < (short)screen_width - iVar2) &&
         ((int)((uint)uVar3 * 0x10) < (int)(short)screen_height)) {
        current_view.view_x = (short)iVar2 + uVar3 * 8;
        current_view.view_width = (short)((short)screen_width - iVar2) + uVar3 * -0x10;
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
      }
      else {
        level_flags_1 = level_flags_1 | 0x100;
      }
      set_player_transform_matrix();
    }
  }
  return;
}
