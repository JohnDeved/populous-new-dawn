#include "../original.h"

// 00418950
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance entering or leaving the world view: view change, turn, drawing mode, music */

void step_world_view(void)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  int iVar4;
  T_vconfig_struct *pvVar5;
  int *piVar6;

  switch(world_view_step) {
  case 0xb:
    restart_globe_clock();
    pause_music();
    stop_all_sounds(1);
    DAT_0089c6eb = vconfig_index_start;
    session_flags = session_flags | 0x100000;
    vconfig_index_start = 4;
    transition_pictures = (byte)((int)(frames_last_second * 3 +
                               ((int)(frames_last_second * 3) >> 0x1f & 3U)) >> 2) & 0xfe;
    if ((char)transition_pictures < '\b') {
      transition_pictures = 8;
    }
    if (' ' < (char)transition_pictures) {
      transition_pictures = 0x20;
    }
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      transition_pictures = (byte)(((int)(char)transition_pictures << 8) / DAT_0089c6a9);
    }
    view_change_left = transition_pictures;
    pvVar5 = &vconfig_struct_0088f004;
    piVar6 = &DAT_0088f062;
    for (iVar4 = 0x17; iVar4 != 0; iVar4 = iVar4 + -1) {
      *piVar6 = pvVar5->curvature;
      pvVar5 = (T_vconfig_struct *)&pvVar5->draw_diameter;
      piVar6 = piVar6 + 1;
    }
    *(short *)piVar6 = (short)pvVar5->curvature;
    world_view_step = 0xc;
    remember_camera_angle();
    transition_pictures = (byte)((int)(frames_last_second * 3 +
                               ((int)(frames_last_second * 3) >> 0x1f & 3U)) >> 2) & 0xfe;
    if ((char)transition_pictures < '\b') {
      transition_pictures = 8;
    }
    if (' ' < (char)transition_pictures) {
      transition_pictures = 0x20;
    }
    iVar4 = (int)(char)transition_pictures;
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      iVar4 = (iVar4 << 8) / DAT_0089c6a9;
    }
    _DAT_0089c6c5 = game_state.tribes[player_tribe].camera_angle;
    DAT_0089ce35 = (undefined1)iVar4;
    DAT_0089c6c7 = 0;
    uVar1 = game_state.tribes[player_tribe].camera_angle;
    sVar2 = turn_direction(0,uVar1);
    sVar3 = angle_distance(0,uVar1);
    DAT_0089c6c9 = (short)((int)(short)(sVar2 * sVar3) / iVar4);
    return;
  case 0xc:
    if (view_change_left == '\x01') {
      set_draw_mode(2,player_tribe * 'e' - 0x38);
      begin_globe_morph();
      world_view_step = 0;
      return;
    }
    break;
  case 0xe:
    session_flags = session_flags | 0x100000;
    vconfig_index_start = DAT_0089c6eb;
    transition_pictures = (byte)((int)(frames_last_second * 3 +
                               ((int)(frames_last_second * 3) >> 0x1f & 3U)) >> 2) & 0xfe;
    if ((char)transition_pictures < '\b') {
      transition_pictures = 8;
    }
    if (' ' < (char)transition_pictures) {
      transition_pictures = 0x20;
    }
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      transition_pictures = (byte)(((int)(char)transition_pictures << 8) / DAT_0089c6a9);
    }
    view_change_left = transition_pictures;
    pvVar5 = &vconfig_struct_0088f004;
    piVar6 = &DAT_0088f062;
    for (iVar4 = 0x17; iVar4 != 0; iVar4 = iVar4 + -1) {
      *piVar6 = pvVar5->curvature;
      pvVar5 = (T_vconfig_struct *)&pvVar5->draw_diameter;
      piVar6 = piVar6 + 1;
    }
    *(short *)piVar6 = (short)pvVar5->curvature;
    world_view_step = 0xf;
    sVar2 = remembered_camera_angle();
    transition_pictures = (byte)((int)(frames_last_second * 3 +
                               ((int)(frames_last_second * 3) >> 0x1f & 3U)) >> 2) & 0xfe;
    if ((char)transition_pictures < '\b') {
      transition_pictures = 8;
    }
    if (' ' < (char)transition_pictures) {
      transition_pictures = 0x20;
    }
    iVar4 = (int)(char)transition_pictures;
    if ((PART(level_flags_1,2,1) & 0x10) != 0) {
      iVar4 = (iVar4 << 8) / DAT_0089c6a9;
    }
    _DAT_0089c6c5 = game_state.tribes[player_tribe].camera_angle;
    DAT_0089ce35 = (undefined1)iVar4;
    uVar1 = game_state.tribes[player_tribe].camera_angle;
    DAT_0089c6c7 = sVar2;
    sVar3 = turn_direction(sVar2,uVar1);
    sVar2 = angle_distance(sVar2,uVar1);
    DAT_0089c6c9 = (short)((int)(short)(sVar3 * sVar2) / iVar4);
    return;
  case 0xf:
    if (view_change_left == '\0') {
      world_view_step = 0x10;
      return;
    }
    break;
  case 0x10:
    resume_music();
    world_view_step = 0;
  }
  return;
}
