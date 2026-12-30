#include "../original.h"

// 0041bae0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the opening camera */

void step_opening_camera(void)

{
  ushort *puVar1;
  bool bVar2;
  ushort uVar3;
  int iVar4;
  undefined2 extraout_var;
  undefined4 local_4;

  if (opening_camera_kind == 0) {
    return;
  }
  if (opening_camera_kind != 1) {
    if (opening_camera_kind != 2) {
      return;
    }
    switch(DAT_0089bbf8) {
    case '\0':
      DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
      DAT_0089bbfb = 0x40;
      return;
    case '\x01':
      goto sw_0041be0d_caseD_1;
    case '\x02':
      DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
      show_message_box(0,0x3c4);
      return;
    case '\x03':
      if (DAT_0089bb83 != '\x01') {
        return;
      }
      DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
      lock_input(0);
      bVar2 = true;
      local_4 = 0xed001b00;
      if (((camera_glides != '\0') && (camera_goal_x == 0x1b00)) &&
         ((camera_goal_y == 0xed00 && (camera_goal_angle == 0x211)))) {
        bVar2 = false;
      }
      if (bVar2) {
        camera_glides = '\0';
        plan_camera_motion(&local_4,0x211);
      }
      cancel_flyby();
      DAT_0089bbfb = 0x40;
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      camera_spin = 0;
      PART(game_state,838940,1) = 0;
      return;
    case '\x04':
      DAT_0089bbfb = DAT_0089bbfb + -1;
      if (0 < DAT_0089bbfb) {
        return;
      }
      DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
      show_message_box(0,0x3c3);
      return;
    case '\x05':
      if (DAT_0089bb83 != '\x01') {
        return;
      }
      DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
      lock_input(0);
      bVar2 = true;
      if ((((camera_glides != '\0') && (DAT_0089bbf3 == camera_goal_x)) &&
          (DAT_0089bbf5 == camera_goal_y)) && (camera_goal_angle == DAT_0089bbf9)) {
        bVar2 = false;
      }
      if (bVar2) {
        camera_glides = '\0';
        plan_camera_motion(&DAT_0089bbf3,CONCAT22(extraout_var,DAT_0089bbf9));
      }
      cancel_flyby();
      DAT_0089bbfb = 0x10;
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      camera_spin = 0;
      PART(game_state,838940,1) = 0;
      return;
    case '\x06':
      DAT_0089bbfb = DAT_0089bbfb + -1;
      if (0 < DAT_0089bbfb) {
        return;
      }
      unlock_input(1);
      opening_camera_kind = 0;
      return;
    default:
      return;
    }
  }
  if (DAT_0089bbf8 != '\0') {
    if (DAT_0089bbf8 == '\x01') {
      if ((DAT_0089bbfb != 0) && (DAT_0089bbfb = DAT_0089bbfb + -1, DAT_0089bbfb != 0)) {
        return;
      }
      DAT_0089bbf8 = 2;
      DAT_0089bbfb = 0x10;
      lock_input(8);
      change_display_setting(10,(short)player_tribe,0);
      local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)((ushort)DAT_0089bbf3 >> 8)) & 0xfffffffe;
      local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)((ushort)DAT_0089bbf5 >> 8),(byte)local_4)) &
                0xfffffeff;
      start_globe_recentre((byte)local_4,(byte)(local_4 >> 8));
      return;
    }
    if (DAT_0089bbf8 != '\x02') {
      return;
    }
    DAT_0089bbfb = DAT_0089bbfb + -1;
    if (0 < DAT_0089bbfb) {
      return;
    }
    unlock_input(8);
    opening_camera_kind = 0;
    return;
  }
  DAT_0089bbf8 = 1;
  DAT_0089bbfb = 4;
  set_draw_mode(0,player_tribe * 'e' - 0x38);
  iVar4 = (int)player_tribe;
  world_view_step = 0;
  puVar1 = &game_state.tribes[iVar4].camera_x;
  *puVar1 = *puVar1 + 0x2000;
  if (level_header.start_angle != 0) {
    game_state.tribes[iVar4].camera_angle = level_header.start_angle;
  }
  if (((byte)level_flags & 8) != 0) goto LAB_0041bc61;
  if (draw_mode == 2) {
    stop_globe_drag();
    begin_globe_return(100000,0xe);
    goto LAB_0041bc61;
  }
  if (pointer_tool == 9) {
    merge_camera_input(0x6c,(uint)((held_input_flags & 0x100) != 0),ground_cell);
    step_box_drag(player_tribe * 0xc65 + 0x89d1c8,&rddata_chunk_data_0089798d);
LAB_0041bc2f:
    clear_pointer_tool();
  }
  else if (pointer_tool == 7) {
    clear_placement_preview();
    clear_guard_post_preview();
    goto LAB_0041bc2f;
  }
  if (world_view_step == 0) {
    world_view_step = 0xb;
  }
LAB_0041bc61:
  while ((((world_view_step != 0 || (view_change_left != '\0')) || (DAT_0089ce35 != '\0')) ||
         (camera_glides != '\0'))) {
    step_world_view();
    step_view_transition();
    if (DAT_0089ce35 != '\0') {
      iVar4 = (int)player_tribe;
      DAT_0089ce35 = DAT_0089ce35 + -1;
      if (DAT_0089c6c9 == 0) {
        DAT_0089ce35 = '\0';
      }
      else if (DAT_0089ce35 == '\0') {
        game_state.tribes[iVar4].camera_angle = DAT_0089c6c7;
      }
      else {
        uVar3 = game_state.tribes[iVar4].camera_angle + DAT_0089c6c9;
        game_state.tribes[iVar4].camera_angle = uVar3;
        game_state.tribes[iVar4].camera_angle = uVar3 & 0x7ff;
      }
      (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
    }
    step_camera_motion();
  }
  world_view_step = 0;
  view_change_left = 0;
  DAT_0089ce35 = 0;
  camera_glides = 0;
  while (globe_rolls != 0) {
    step_globe_morph();
  }
  lock_input(8);
  change_display_setting(10,(short)player_tribe,0);
  return;
sw_0041be0d_caseD_1:
  DAT_0089bbfb = DAT_0089bbfb + -1;
  if (0 < DAT_0089bbfb) {
    return;
  }
  DAT_0089bbf8 = DAT_0089bbf8 + '\x01';
  return;
}
