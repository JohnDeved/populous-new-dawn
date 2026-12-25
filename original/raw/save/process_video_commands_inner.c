#include "../original.h"

// 0043de90
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void process_video_commands_inner(T_rddata_chunk_data *param_1)

{
  ushort *puVar1;
  undefined1 *puVar2;
  T_vconfig_struct *pvVar3;
  char cVar4;
  byte bVar5;
  short sVar6;
  int iVar7;
  int iVar8;
  ushort uVar9;
  ushort local_6;
  short place_4[2];

  cVar4 = (char)param_1->type;
  if (cVar4 != '\0') {
    iVar7 = (int)player_tribe;
    iVar8 = *(int *)&param_1->field_0x6;
    sVar6 = (short)iVar8;
    switch(cVar4) {
    case '\x05':
      puVar1 = &game_state.tribes[iVar7].camera_x;
      *puVar1 = *puVar1 + sVar6;
      break;
    case '\x06':
      puVar2 = &game_state.tribes[iVar7].field_0x28;
      *(short *)puVar2 = *(short *)puVar2 + sVar6;
      break;
    case '\a':
      puVar1 = &game_state.tribes[iVar7].camera_y;
      *puVar1 = *puVar1 + sVar6;
      break;
    case '\b':
      uVar9 = game_state.tribes[iVar7].camera_angle + sVar6;
      game_state.tribes[iVar7].camera_angle = uVar9;
      game_state.tribes[iVar7].camera_angle = uVar9 & 0x7ff;
      break;
    case '\t':
      iVar8 = vconfig_index * 5 + (int)vconfig_index_start;
      uVar9 = vconfig_dat_mem[iVar8].pitch + sVar6;
      vconfig_dat_mem[iVar8].pitch = uVar9;
      vconfig_dat_mem[iVar8].pitch = uVar9 & 0x7ff;
      apply_view_preset();
      break;
    case '\v':
      vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].scale =
           vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].scale + iVar8;
      apply_view_preset();
      break;
    case '\r':
      iVar8 = vconfig_index * 5 + (int)vconfig_index_start;
      sVar6 = vconfig_dat_mem[iVar8].horizon_row + sVar6;
      vconfig_dat_mem[iVar8].horizon_row = sVar6;
      if (sVar6 < 0) {
        vconfig_dat_mem[iVar8].horizon_row = 0;
      }
      if ((short)screen_height < vconfig_dat_mem[iVar8].horizon_row) {
        vconfig_dat_mem[iVar8].horizon_row = screen_height;
      }
      apply_view_preset();
      break;
    case '\x0f':
      vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].centre_offset_x =
           vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].centre_offset_x + sVar6;
      apply_view_preset();
      break;
    case '\x10':
      vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].centre_offset_y =
           vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].centre_offset_y + sVar6;
      apply_view_preset();
      break;
    case '\x16':
    case 'M':
      uVar9 = (ushort)*(undefined4 *)&param_1->field_0x2;
      local_6 = uVar9 & 0xfefe;
      place_4[0] = ((uVar9 & 0xfe) + 1) * 0x100;
      place_4[1] = ((local_6 >> 8) + 1) * 0x100;
      iVar7 = play_sound(0,0xde,0);
      if (iVar7 != 0) {
        slide_voice(iVar7,0);
      }
      request_camera_focus(place_4,iVar8,(char)param_1->type == 'M');
      break;
    case '!':
      iVar7 = vconfig_index * 5 + (int)vconfig_index_start;
      iVar8 = vconfig_dat_mem[iVar7].draw_diameter + iVar8;
      vconfig_dat_mem[iVar7].draw_diameter = iVar8;
      if (iVar8 < 8) {
        vconfig_dat_mem[iVar7].draw_diameter = 8;
      }
      if (0xdc < vconfig_dat_mem[iVar7].draw_diameter) {
        vconfig_dat_mem[iVar7].draw_diameter = 0xdc;
      }
      round_land_bounds(vconfig_dat_mem[iVar7].draw_diameter);
      apply_view_preset();
      break;
    case '\"':
      pvVar3 = vconfig_dat_mem + vconfig_index * 5 + (int)vconfig_index_start;
      iVar8 = iVar8 * 0x100 + pvVar3->curvature;
      pvVar3->curvature = iVar8;
      if (iVar8 < 0) {
        pvVar3->curvature = 0;
      }
      if (0x20000 < pvVar3->curvature) {
        pvVar3->curvature = 0x20000;
      }
      apply_view_preset();
      break;
    case '4':
      iVar8 = vconfig_index * 5 + (int)vconfig_index_start;
      bVar5 = vconfig_dat_mem[iVar8].bounds_kind;
      vconfig_dat_mem[iVar8].bounds_kind = 0;
      if (bVar5 == 0) {
        vconfig_dat_mem[iVar8].bounds_kind = 1;
      }
      apply_view_preset();
      (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
      break;
    case '5':
      iVar7 = vconfig_index * 5 + (int)vconfig_index_start;
      iVar8 = vconfig_dat_mem[iVar7].depth_offset + iVar8;
      vconfig_dat_mem[iVar7].depth_offset = iVar8;
      if (iVar8 < 2000) {
        vconfig_dat_mem[iVar7].depth_offset = 2000;
      }
      if (300000 < vconfig_dat_mem[iVar7].depth_offset) {
        vconfig_dat_mem[iVar7].depth_offset = 300000;
      }
      apply_view_preset();
      break;
    case '6':
      iVar7 = vconfig_index * 5 + (int)vconfig_index_start;
      iVar8 = vconfig_dat_mem[iVar7].perspective_shift + iVar8;
      vconfig_dat_mem[iVar7].perspective_shift = iVar8;
      if (iVar8 < 1) {
        vconfig_dat_mem[iVar7].perspective_shift = 1;
      }
      if (0x10 < vconfig_dat_mem[iVar7].perspective_shift) {
        vconfig_dat_mem[iVar7].perspective_shift = 0x10;
      }
      apply_view_preset();
      break;
    case 'j':
    case 'k':
    case 'l':
      step_box_drag(iVar7 * 0xc65 + 0x89d1c8,param_1);
    }
  }
  step_camera_input(*(undefined1 *)((int)&param_1->type + 1));
  return;
}
