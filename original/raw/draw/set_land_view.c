#include "../original.h"

// 0046e700
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Copy the view preset into the projection */

void set_land_view(T_vconfig_struct *param_1)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  int iVar6;

  minimap_interpolation_adj_1 = param_1->view_x;
  minimap_interpolation_adj_2 = param_1->view_y;
  screen_width_2 = param_1->view_width;
  screen_height_2 = param_1->view_height;
  _DAT_0087ca74 = param_1->draw_diameter;
  scaling_correction = param_1->curvature;
  scaling_perspective_param = param_1->perspective_shift;
  depth_offset = param_1->depth_offset;
  sprite_reference_scale = param_1->sprite_reference_scale;
  sprite_enlargement = (int)(short)param_1->sprite_enlargement;
  screen_width_2_half = param_1->centre_offset_x + (short)screen_width_2 / 2;
  screen_height_2_half = param_1->centre_offset_y + (short)screen_height_2 / 2;
  _DAT_0087ca94 = 0;
  _DAT_0087ca96 = 0;
  DAT_0087ca98 = 0;
  DAT_0087ca9a = 0;
  minimap_ref_1 = (ushort)screen_coord_3_x;
  pointer_x = minimap_ref_1 - minimap_interpolation_adj_1;
  minimap_ref_2 = (ushort)screen_coord_3_y;
  pointer_y = minimap_ref_2 - minimap_interpolation_adj_2;
  if (((byte)session_flags & 1) != 0) {
    iVar4 = (int)(short)minimap_interpolation_adj_1;
    iVar2 = (short)minimap_ref_1 + -0x78;
    iVar5 = (short)minimap_ref_2 + -0x78;
    iVar6 = (short)minimap_ref_1 + 0x78;
    iVar3 = (short)minimap_ref_2 + 0x78;
    if (iVar2 < iVar4) {
      iVar2 = iVar4;
    }
    iVar1 = (short)screen_width_2 + iVar4;
    if (iVar1 < iVar2) {
      iVar2 = iVar1;
    }
    if (iVar6 < iVar4) {
      iVar6 = iVar4;
    }
    if (iVar1 < iVar6) {
      iVar6 = iVar1;
    }
    iVar4 = (int)(short)minimap_interpolation_adj_2;
    if (iVar5 < iVar4) {
      iVar5 = iVar4;
    }
    iVar1 = (short)screen_height_2 + iVar4;
    if (iVar1 < iVar5) {
      iVar5 = iVar1;
    }
    if (iVar3 < iVar4) {
      iVar3 = iVar4;
    }
    if (iVar1 < iVar3) {
      iVar3 = iVar1;
    }
    _DAT_0087ca94 = (short)iVar2;
    DAT_0087ca98 = (short)iVar6 - _DAT_0087ca94;
    _DAT_0087ca96 = (short)iVar5;
    DAT_0087ca9a = (short)iVar3 - _DAT_0087ca96;
    if ((short)DAT_0087ca98 < 0) {
      DAT_0087ca98 = 0;
    }
    if ((short)screen_width_2 < (short)DAT_0087ca98) {
      DAT_0087ca98 = screen_width_2;
    }
    if ((short)DAT_0087ca9a < 0) {
      DAT_0087ca9a = 0;
    }
    if ((short)screen_height_2 < (short)DAT_0087ca9a) {
      DAT_0087ca9a = screen_height_2;
    }
  }
  if ((((*(uint32_t *)&render_state_flags) & 0x80) != 0) &&
     ((*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) & 0xffffff7f, param_1->bounds_kind == 1)) {
    quad_land_bounds(param_1);
  }
  return;
}
