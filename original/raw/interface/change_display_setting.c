#include "../original.h"

// 00479f00
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Carry out a numbered setting change: resolution, picture size, pause, control panel or camera
   view */

void change_display_setting(byte param_1,ushort param_2,int param_3)

{
  bool bVar1;
  char cVar2;
  int iVar3;
  uint uVar4;
  int iVar5;
  uint uVar6;
  T_vconfig_struct *pvVar7;
  int *piVar8;
  T_vconfig_struct *pvVar9;
  sbyte local_101;
  wchar_t local_100 [128];

  bVar1 = false;
  uVar6 = (uint)param_2;
LAB_00479f1d:
  iVar3 = param_1 - 1;
  local_101 = (sbyte)uVar6;
  switch(iVar3) {
  case 0:
  case 1:
    if (((session_flags & 8) != 0) && ((level_header.flags & 4) != 0)) {
      return;
    }
    if ((session_flags & 0x100000) != 0) {
      return;
    }
    if (param_1 == 1) {
      bVar1 = true;
      if ((ushort)uVar6 == 0) {
        if ((uint)screen_resolutions_number_1 - (uint)screen_resolution_index_current == 1) {
          screen_resolution_index_current = 0;
        }
        else {
          screen_resolution_index_current = screen_resolution_index_current + 1;
        }
      }
      else if (screen_resolution_index_current == 0) {
        screen_resolution_index_current = screen_resolutions_number_1 - 1;
      }
      else {
        screen_resolution_index_current = screen_resolution_index_current - 1;
      }
      uVar6 = (uint)screen_resolution_index_current;
    }
    else {
      uVar6 = uVar6 & 0xffff;
    }
    change_screen_mode(screen_resolutions[uVar6].width,screen_resolutions[uVar6].height,
                       screen_resolutions[uVar6].bits);
    refresh_screen_layout();
    centre_pointer();
    set_font_polypool_mem_ptr();
    if (!bVar1) {
      return;
    }
    _swprintf(local_100,u__d_x__d_x__d_0059dec4,(int)(short)screen_width,(int)(short)screen_height,
              (int)(short)screen_pixel_bits);
    status_flags = status_flags | 1;
    _wcsncpy(status_line.text,local_100,0x50);
    status_line.tribe = 0xff;
    status_line.text[79] = 0;
    status_text_time = 0x30;
    status_line.kind = 0;
    return;
  case 2:
  case 3:
    if ((param_1 == 3) && (_DAT_0089c6c3 < 0x20)) {
      set_view_size((char)_DAT_0089c6c3 + '\x01',1);
    }
    if ((param_1 == 4) && (0 < _DAT_0089c6c3)) {
      set_view_size((char)_DAT_0089c6c3 + -1,1);
    }
    update_horizon();
    if (_DAT_0089c6c3 == 0) {
      if (vconfig_dat_mem[vconfig_index * 5 + (int)vconfig_index_start].field_0x55 == '\0') {
        level_flags_2 = level_flags_2 | 0x8000;
        return;
      }
      level_flags_2 = level_flags_2 & 0xffff7fff;
      return;
    }
    level_flags_2 = level_flags_2 & 0xffff7fff;
    return;
  case 4:
  case 9:
    if (param_1 == 5) {
    }
    cVar2 = (char)((session_flags & 2) >> 1);
    if (param_1 == 10) {
      if (param_3 == 0) {
        session_flags = session_flags & 0xfffffffd;
      }
      else {
        session_flags = session_flags | 2;
      }
    }
    else {
      session_flags = session_flags ^ 2;
    }
    uVar4 = session_flags & 2;
    if (uVar4 == 0) {
      resume_sounds();
      status_flags = status_flags & 0xfffd;
      pause_line.text[0] = 0;
      pause_line.kind = 0;
      if (cVar2 == '\0') {
        pause_line.kind = 0;
        pause_line.text[0] = 0;
        return;
      }
      swap_clock_form();
      return;
    }
    pause_sounds();
    status_flags = status_flags | 2;
    _wcsncpy(pause_line.text,DAT_00972f44,0x50);
    pause_line.text[79] = 0;
    if (player_tribe == local_101) {
      local_101 = -1;
    }
    else if (local_101 != -1) {
      local_101 = (&DAT_008956ab)[local_101];
    }
    pause_line.tribe = local_101;
    pause_line.kind = 0;
    if ((char)('\x01' - (uVar4 == 0)) == cVar2) {
      pause_line.kind = 0;
      pause_line.text[79] = 0;
      return;
    }
    swap_clock_form();
    if (param_1 != 10) {
      return;
    }
    return;
  case 5:
    DAT_0089ce5b = local_101;
    session_flags = session_flags | 0x80000000;
    DAT_0089ce5a = 2;
    return;
  case 6:
    DAT_0089ce5b = local_101;
    session_flags = session_flags | 0x80000000;
    DAT_0089ce5a = 3;
    return;
  case 7:
    if ((((byte)demo_flags & 8) == 0) && (((byte)game_state.game_flags & 2) == 0)) {
      if (param_3 == 0) {
        session_flags = session_flags ^ 4;
        goto LAB_0047a3a2;
      }
      if (param_3 < 1) {
        session_flags = session_flags & 0xfffffffb;
        goto LAB_0047a3a2;
      }
    }
    session_flags = session_flags | 4;
LAB_0047a3a2:
    set_view_size(_DAT_0089c6c3,1);
    return;
  case 8:
    session_flags = session_flags ^ 0x400;
    if ((session_flags & 0x400) != 0) {
      return;
    }
    status_line.text[0] = 0;
    status_line.kind = 0;
    status_text_time = 0;
    status_flags = status_flags & 0xfffe;
    return;
  case 10:
    session_flags = session_flags ^ 0x10000;
    return;
  case 0xb:
    if (param_3 == 0) {
      session_flags = session_flags | 0x100000;
      DAT_0089c6eb = vconfig_index_start;
      vconfig_index_start = local_101;
      if (local_101 < 0) {
        vconfig_index_start = 4;
      }
      if (4 < vconfig_index_start) {
        vconfig_index_start = 0;
      }
      view_change_left = view_transition_frames();
      pvVar7 = &vconfig_struct_0088f004;
      piVar8 = &DAT_0088f062;
      for (iVar3 = 0x17; iVar3 != 0; iVar3 = iVar3 + -1) {
        *piVar8 = pvVar7->curvature;
        pvVar7 = (T_vconfig_struct *)&pvVar7->draw_diameter;
        piVar8 = piVar8 + 1;
      }
      *(short *)piVar8 = (short)pvVar7->curvature;
      return;
    }
    vconfig_index_start = local_101;
    apply_view_preset();
    return;
  case 0xc:
    if ((ushort)uVar6 < 2) {
      return;
    }
    iVar3 = is_resolution_640_480(screen_resolution_index_current);
    pvVar7 = vconfig_dat_mem + iVar3 * 5;
    pvVar9 = vconfig_dat_mem + (uVar6 & 0xffff) + iVar3 * 5;
    for (iVar5 = 0x17; iVar5 != 0; iVar5 = iVar5 + -1) {
      pvVar9->curvature = pvVar7->curvature;
      pvVar7 = (T_vconfig_struct *)&pvVar7->draw_diameter;
      pvVar9 = (T_vconfig_struct *)&pvVar9->draw_diameter;
    }
    *(short *)&pvVar9->curvature = (short)pvVar7->curvature;
    apply_view_preset();
    return;
  case 0xd:
    vconfig_index = local_101;
    if (local_101 < 0) {
      vconfig_index = 9;
    }
    if (vconfig_index < 10) {
      return;
    }
    vconfig_index = 0;
    return;
  case 0xe:
    break;
  default:
    return;
  }
  uVar6 = 0xffffffff;
  if (param_3 < 1) {
    if (draw_mode != 2) {
      if (vconfig_index_start == '\0') {
        uVar6 = 2;
      }
      else if (vconfig_index_start == '\x02') {
        toggle_world_view();
      }
      else if (vconfig_index_start == '\x03') goto LAB_00479fa0;
    }
  }
  else if (draw_mode == 2) {
    DAT_0089c6eb = 2;
    toggle_world_view();
  }
  else if (vconfig_index_start == '\0') {
    uVar6 = 3;
  }
  else if (vconfig_index_start == '\x02') {
LAB_00479fa0:
    uVar6 = 0;
  }
  if ((int)uVar6 < 0) {
    return;
  }
  param_1 = 0xc;
  param_3 = 0;
  goto LAB_00479f1d;
}
