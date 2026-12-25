#include "../original.h"

// 004aab80
/* WARNING: Removing unreachable block (ram,0x004ac214) */
/* WARNING: Removing unreachable block (ram,0x004ac21a) */
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Carry out an interface command (large switch) */

void process_cmd(int cmd,int arg_1,int arg_2)

{
  T_tribe *tribe;
  byte *pbVar1;
  byte bVar2;
  byte bVar3;
  undefined1 uVar4;
  undefined1 uVar5;
  T_building *building;
  undefined1 uVar6;
  bool bVar7;
  bool bVar8;
  bool bVar9;
  bool bVar10;
  sbyte tribe_num;
  undefined1 uVar11;
  byte bVar12;
  char cVar13;
  ushort uVar14;
  undefined2 uVar20;
  T_struct_g2 *psVar15;
  int iVar16;
  undefined2 extraout_var;
  int iVar17;
  undefined4 uVar18;
  T_object *poVar19;
  int *piVar21;
  uint uVar22;
  T_person *ppVar23;
  T_object *poVar24;
  wchar_t *pwVar25;
  short sVar26;
  char cVar27;
  uint uVar28;
  byte bStack_338;
  byte bStack_337;
  undefined4 local_334;
  struct __attribute__((packed)) { uint local_330; short local_32c; short local_32a; undefined1 local_328; undefined1 uStack_327; undefined2 local_326; char gap_320[4]; undefined8 local_320; int local_318; int local_314; int local_310[60]; undefined4 local_220; char gap_110[268]; char local_110[272]; } frame_330;

  tribe_num = player_tribe;
  uVar22 = (uint)player_tribe;
  bVar7 = true;
  tribe = game_state.tribes + uVar22;
  cVar13 = (char)cmd;
  uVar20 = (undefined2)(uVar22 * 0xc65 >> 0x10);
  switch(cmd) {
  case 0xd:
    change_display_setting(1,0,0);
    break;
  case 0xe:
    change_display_setting(1,1,0);
    break;
  case 0xf:
    if ((pointer_tool != 4) && (iVar16 = window_is_open(2), iVar16 == 0)) {
      if ((session_flags & 8) == 0) {
        change_display_setting(5,uVar22,0);
      }
      else {
        set_tribe_command(player_tribe,0x1d,0,0);
      }
    }
    break;
  case 0x10:
    if ((pointer_tool != 4) && (iVar16 = window_is_open(2), iVar16 == 0)) {
      set_tribe_command(player_tribe,0x1f,0,0);
    }
    break;
  case 0x11:
  case 0x19:
  case 0x1b:
  case 0x1c:
  case 0x1d:
  case 0x2c:
  case 0x2d:
  case 0x9f:
    break;
  case 0x12:
    if ((session_flags & 0x8000) != 0) {
      start_rolling_demo(1,1);
    }
    break;
  case 0x13:
    change_display_setting(8,0,0);
    break;
  case 0x14:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x17,1,1);
    }
    break;
  case 0x15:
    if (DAT_0059ce08 == 0) {
      if ((PART(game_state,838239,1) & 1) == 0) {
        keep_building_tool_over_world_view();
        toggle_world_view();
      }
    }
    else {
      DAT_0059ce08 = 0;
    }
    break;
  case 0x16:
    toggle_encyclopaedia(0);
    break;
  case 0x17:
    break;
  default:
    bVar7 = false;
    break;
  case 0x1e:
  case 0x1f:
  case 0x20:
  case 0x21:
    save_camera_place(cmd + -0x1e);
    break;
  case 0x22:
  case 0x23:
  case 0x24:
  case 0x25:
    if ((game_state.tribes[uVar22].flags2 & 1 << (cVar13 - 0x20U & 0x1f)) != 0) {
      uVar4 = game_state.routes[399].points[cmd + 0x11].unused;
      frame_330.local_220 = (T_person *)(CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_220) + 1))->v,uVar4) & 0xfffffffe);
      uVar5 = game_state.routes[399].points[cmd + 0x12].y;
      uVar14 = CONCAT11(uVar5,(undefined1)frame_330.local_220);
      frame_330.local_220 = (T_person *)(CONCAT22(PART(frame_330.local_220,2,2),uVar14) & 0xfffffeff);
      merge_camera_input(0x16,uVar14 & 0xfeff,(uint)game_state.markers[cmd + -0x26]);
    }
    break;
  case 0x2e:
    game_state.sun_strength = game_state.sun_strength - 1;
    if (game_state.sun_strength == 0xff) {
      game_state.sun_strength = 0;
    }
    reset_sun_direction();
    break;
  case 0x2f:
    game_state.sun_strength = game_state.sun_strength + 1;
    if (0x3f < game_state.sun_strength) {
      game_state.sun_strength = 0x3f;
    }
    reset_sun_direction();
    break;
  case 0x30:
    game_state.sun_ambient = game_state.sun_ambient - 1;
    if (game_state.sun_ambient == 0xff) {
      game_state.sun_ambient = 0;
    }
    reset_sun_direction();
    break;
  case 0x31:
    game_state.sun_ambient = game_state.sun_ambient + 1;
    if (0x1f < game_state.sun_ambient) {
      game_state.sun_ambient = 0x1f;
    }
    reset_sun_direction();
    break;
  case 0x32:
    DAT_0089ce40 = DAT_0089ce40 - 1;
    if (DAT_0089ce40 < 2) {
      DAT_0089ce40 = 2;
    }
    break;
  case 0x33:
    DAT_0089ce40 = DAT_0089ce40 + 1;
    if ((int)(DAT_0089ce3f - 3) < (int)(uint)DAT_0089ce40) {
      DAT_0089ce40 = DAT_0089ce3f - 3;
    }
    break;
  case 0x34:
    DAT_0089ce3f = DAT_0089ce3f - 1;
    if ((uint)DAT_0089ce3f < DAT_0089ce40 + 3) {
      DAT_0089ce3f = DAT_0089ce40 + 3;
    }
    break;
  case 0x35:
    DAT_0089ce3f = DAT_0089ce3f + 1;
    if (0x32 < DAT_0089ce3f) {
      DAT_0089ce3f = 0x32;
    }
    break;
  case 0x36:
    land_darkening_start = land_darkening_start + 200;
    if (0x6e00 < land_darkening_start) {
      land_darkening_start = 0x6e00;
    }
    break;
  case 0x37:
    land_darkening_start = land_darkening_start + -200;
    if (land_darkening_start < -0x6e00) {
      land_darkening_start = -0x6e00;
    }
    break;
  case 0x38:
    land_distance_darkening = land_distance_darkening + 1;
    break;
  case 0x39:
    land_distance_darkening = land_distance_darkening - 1;
    break;
  case 0x3a:
    DAT_0089ce49 = DAT_0089ce49 + 200;
    if (0x6e00 < DAT_0089ce49) {
      DAT_0089ce49 = 0x6e00;
    }
    break;
  case 0x3b:
    DAT_0089ce49 = DAT_0089ce49 + -200;
    if (DAT_0089ce49 < -0x6e00) {
      DAT_0089ce49 = -0x6e00;
    }
    break;
  case 0x3c:
    DAT_0089ce42 = DAT_0089ce42 + '\x01';
    break;
  case 0x3d:
    DAT_0089ce42 = DAT_0089ce42 + -1;
    break;
  case 0x3e:
    if (((load_level_flags & 0x4000000) == 0) &&
       (((session_flags & 8) == 0 || ((session_flags & 0x8000) != 0)))) {
      set_tribe_command(player_tribe,0x15,0xffffffff,0);
    }
    break;
  case 0x3f:
    if (((load_level_flags & 0x4000000) == 0) &&
       (((session_flags & 8) == 0 || ((session_flags & 0x8000) != 0)))) {
      set_tribe_command(player_tribe,0x15,1,0);
    }
    break;
  case 0x40:
    if (((load_level_flags & 0x4000000) == 0) || ((session_flags & 0x8000) != 0)) {
      if ((session_flags & 8) == 0) {
        change_display_setting(6,0,0);
      }
      else {
        set_tribe_command(player_tribe,0x29,0xc,0);
      }
    }
    break;
  case 0x41:
    if (((load_level_flags & 0x4000000) == 0) || ((session_flags & 0x8000) != 0)) {
      if ((session_flags & 8) == 0) {
        change_display_setting(6,1,0);
      }
      else {
        set_tribe_command(player_tribe,0x29,0xc,0);
      }
    }
    break;
  case 0x42:
    if (((load_level_flags & 0x4000000) == 0) || ((session_flags & 0x8000) != 0)) {
      if ((session_flags & 8) == 0) {
        change_display_setting(7,0,0);
      }
      else {
        set_tribe_command(player_tribe,0x28,0xc,0);
      }
    }
    break;
  case 0x43:
    if ((((load_level_flags & 0x4000000) == 0) || ((session_flags & 0x8000) != 0)) &&
       ((session_flags & 8) == 0)) {
      change_display_setting(7,0xc,0);
    }
    break;
  case 0x44:
    if ((session_flags & 8) != 0) {
      set_tribe_command(player_tribe,0x14,uVar22,0);
    }
    break;
  case 0x46:
    break;
  case 0x47:
    held_input_flags = held_input_flags | 1;
    break;
  case 0x48:
    held_input_flags = held_input_flags & 0xfffe;
    break;
  case 0x49:
    DAT_00895d9a = DAT_00895d9a + 1;
    if (DAT_00895d9e + -1 < (int)DAT_00895d9a) {
      DAT_00895d9a = 0;
    }
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,0);
    break;
  case 0x4a:
    DAT_00895d9a = DAT_00895d9a + -1;
    if (DAT_00895d9a < 0) {
      DAT_00895d9a = DAT_00895d9e + -1;
    }
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,0);
    break;
  case 0x4b:
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,
                      -*(int *)((uint8_t *)&DAT_005a8ac1 + DAT_00895d9a * 0x34));
    break;
  case 0x4c:
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,
                      *(uint *)((uint8_t *)&DAT_005a8ac1 + DAT_00895d9a * 0x34));
    break;
  case 0x4d:
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,
                      -*(int *)((uint8_t *)&DAT_005a8ac5 + DAT_00895d9a * 0x34));
    break;
  case 0x4e:
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,
                      *(uint *)((uint8_t *)&DAT_005a8ac5 + DAT_00895d9a * 0x34));
    break;
  case 0x4f:
    held_input_flags = held_input_flags | 2;
    break;
  case 0x50:
    held_input_flags = held_input_flags & 0xfffd;
    break;
  case 0x51:
    if ((session_flags & 0x8000) == 0) {
      held_input_flags = held_input_flags & 0xfffd;
      open_text_prompt(4,5);
    }
    else {
      session_flags = session_flags & 0xffff7fff;
      get_global_file_path(&frame_330.local_220,&DAT_005999ec,0);
      _sprintf(frame_330.local_110,s__s_key_def_dat_005ae02c,&frame_330.local_220);
      iVar16 = get_file_attrs(frame_330.local_110);
      if (iVar16 != 0) {
        read_key_def(frame_330.local_110);
      }
      show_status_text(DAT_00972cb8,0x10,player_tribe,0);
    }
    break;
  case 0x52:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x31,0,10000);
    }
    break;
  case 0x53:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x76,0,0);
    }
    break;
  case 0x54:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x41,0,0);
    }
    break;
  case 0x55:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x44,0,0);
    }
    break;
  case 0x56:
    if ((session_flags & 8) == 0) {
      set_tribe_command(player_tribe,0x45,0,0);
    }
    break;
  case 0x57:
    build_sunlight_tables();
    update_cell_shading(0,0x40);
    break;
  case 0x58:
    if ((PART(game_state,838239,1) & 1) == 0) {
      change_display_setting(0xd,CONCAT22(uVar20,(short)vconfig_index_start),0);
    }
    break;
  case 0x5d:
    ppVar23 = game_state.tribes[uVar22].shaman;
    if (ppVar23 != (T_person *)0x0) {
      merge_camera_input(0x16,CONCAT11((char)(ppVar23->y >> 8),(char)(ppVar23->x >> 8)) & 0xfefe,
                         (int)(short)game_state.tribes[uVar22].camera_angle);
    }
    break;
  case 99:
    if ((10 < game_state.turn) && ((load_level_flags & 0x4000000) == 0)) {
      if ((session_flags & 0x6000000) == 0) {
        level_flags_1 = level_flags_1 ^ 0x20;
      }
      else if ((level_flags_1 & 0x20) != 0) {
        stop_sounds_at_once();
        level_flags_1 = level_flags_1 ^ 0x20;
        leave_result();
      }
    }
    break;
  case 100:
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 8;
    break;
  case 0x65:
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) & 0xfffffff7;
    break;
  case 0x66:
    click_message_box(arg_1,arg_2);
    break;
  case 0x97:
    if ((game_state.tribes[uVar22].flags & 0x80) == 0) {
      set_tribe_command(player_tribe,0x5f,1,0);
    }
    else {
      set_tribe_command(player_tribe,0x5f,0,0);
    }
    break;
  case 0x99:
    middle_drag_y = (undefined2)arg_2;
    middle_drag_x = (undefined2)arg_1;
    if ((int)((short)screen_height * 0xd + ((short)screen_height * 0xd >> 0x1f & 0xfU)) >> 4 < arg_2
       ) {
      middle_drag = 2;
      if (DAT_0098e910 == '\0') {
        DAT_0098e910 = '\x02';
      }
      _DAT_0098e911 = arg_1;
      _DAT_0098e915 = arg_2;
      move_mouse_pointer(arg_1,arg_2);
    }
    else {
      middle_drag = 1;
      if (DAT_0098e910 == '\0') {
        DAT_0098e910 = '\x01';
      }
      _DAT_0098e911 = arg_1;
      _DAT_0098e915 = arg_2;
      move_mouse_pointer(arg_1,arg_2);
    }
    break;
  case 0x9a:
    DAT_0098e910 = '\0';
    middle_drag = 0;
    break;
  case 0x9b:
    if (DAT_0059ce08 == 0) {
      if ((session_flags & 8) == 0) {
        cancel_pointer_tool();
        if ((level_flags_1 & 0xc00000) != 0) {
          if (DAT_008956d3 != (FILE *)0x0) {
            _fclose(DAT_008956d3);
            DAT_008956d3 = (FILE *)0x0;
          }
          if (DAT_008956d7 != (FILE *)0x0) {
            _fclose(DAT_008956d7);
          }
          DAT_008956d7 = (FILE *)0x0;
          DAT_008956d3 = (FILE *)0x0;
          level_flags_1 = level_flags_1 & 0xff3fffff;
        }
        clear_mouse_buttons();
        process_cmd(0x9a,0,0);
        iVar16 = window_is_open(2);
        if (iVar16 == 0) {
          open_pause_menu();
        }
        else {
          toggle_encyclopaedia(0);
        }
      }
      else {
        open_pause_menu();
      }
    }
    else {
      DAT_0059ce08 = 0;
    }
    break;
  case 0x9c:
    switch(DAT_0089ce5a) {
    case 1:
      cancel_pointer_tool();
      if (DAT_0089ce5b == '\0') {
        if ((DAT_0089569d == '\0') || (game_state.tribes_in_level < 2)) {
          clear_tribe_session(1);
        }
        else {
          iVar16 = 0;
          psVar15 = struct_g2_ARRAY_00894cfe;
          session_flags = session_flags | 0x40;
          do {
            if (((*(byte *)psVar15 & 0xf) != 0) && ((*(uint *)&psVar15->field_0x1 & 4) == 0)) {
              (&DAT_008956a2)[iVar16] = 0;
              break;
            }
            psVar15 = psVar15 + 1;
            iVar16 = iVar16 + 1;
          } while (psVar15 < struct_g1_ARRAY_00894da6);
          DAT_008956a6 = 0;
        }
      }
      break;
    case 2:
      if (DAT_0089ce5b == '\0') {
        uVar18 = 9;
      }
      else if (DAT_0089ce5b == '\x01') {
        uVar18 = 10;
      }
      else {
        uVar18 = 9;
      }
      iVar16 = load_game(uVar18);
      if (iVar16 == 0) {
        pwVar25 = u__s___s_005cdbe8;
        uVar18 = DAT_00972f38;
      }
      else {
        load_level_flags = load_level_flags & 0xfbffffff;
        if (iVar16 == 2) {
          cVar27 = '\n';
        }
        else {
          cVar27 = '\x02';
        }
        set_interface_state_2_3(cVar27);
        clear_outcome();
        pwVar25 = u__s___s_005cdbf8;
        uVar18 = DAT_00972f34;
      }
      _swprintf((wchar_t *)&frame_330.local_320,pwVar25,DAT_00972f3c,uVar18);
      show_status_text((wchar16 *)&frame_330.local_320,0x10,-1,0);
      break;
    case 3:
      if (DAT_0089ce5b == '\0') {
        uVar18 = 9;
      }
      else if (DAT_0089ce5b == '\x01') {
        uVar18 = 10;
      }
      else {
        uVar18 = 9;
      }
      iVar16 = save_game(uVar18);
      if (iVar16 == 0) {
        pwVar25 = u__s___s_005cdbc8;
        uVar18 = DAT_00972f38;
      }
      else {
        pwVar25 = u__s___s_005cdbd8;
        uVar18 = DAT_00972f34;
      }
      _swprintf((wchar_t *)&frame_330.local_320,pwVar25,DAT_00972f40,uVar18);
      show_status_text((wchar16 *)&frame_330.local_320,0x10,-1,0);
      break;
    case 4:
      DAT_005fcb14 = 1;
    }
    session_flags = session_flags & 0x7fffffff;
    break;
  case 0x9d:
    DAT_005fcb14 = 2;
    session_flags = session_flags & 0x7fffffff;
    break;
  case 0x9e:
    change_display_setting(0xb,0,0);
    break;
  case 0xa0:
    held_input_flags = held_input_flags | 8;
    break;
  case 0xa1:
  case 0xa3:
    held_input_flags = held_input_flags & 0xffd7;
    break;
  case 0xa2:
    held_input_flags = held_input_flags | 0x20;
    break;
  case 0xa4:
  case 0xa5:
  case 0xa6:
  case 0xa7:
  case 0xa8:
  case 0xa9:
  case 0xaa:
  case 0xab:
    break;
  case 0xae:
    start_camera_turn(0);
    break;
  case 0xaf:
    iVar16 = window_is_open(2);
    if ((iVar16 == 0) && (message_box_text != 0)) {
      show_message_box(message_box_mode,(int)message_box_text);
    }
    break;
  case 0xb0:
    if ((message_box_state == 2) || (message_box_state == 3)) {
      message_box_state = 0;
      DAT_0089bb83 = '\x01';
      if (message_box_tab != -1) {
        close_message(CONCAT31((int3)(uVar22 * 0xc65 >> 8),message_box_tab));
      }
      change_display_setting(10,(short)player_tribe,0);
      unlock_input(0x10);
      if (DAT_0089bb87 != '\0') {
        message_box_state = 4;
      }
      if (DAT_0089bb83 == '\x02') {
        message_box_state = 0;
        process_cmd(0x9b,0,0);
      }
    }
    break;
  case 0xb1:
    set_interface_state_2_3('\v');
    break;
  case 0xb4:
    iVar16 = stay_selected_on();
    if (iVar16 == 0) {
      switch_stay_selected_on();
    }
    else {
      switch_stay_selected_off();
    }
    iVar16 = stay_selected_on();
    _swprintf((wchar_t *)&frame_330.local_320,u__s___s_005cdbb8,DAT_0097325c,(&texts)[(iVar16 == 0) + 0xe9]);
    show_status_text((wchar16 *)&frame_330.local_320,0x10,-1,0);
    break;
  case 0xb7:
    group_number_timers[0] = -1;
    group_number_timers[1] = -1;
    group_number_timers[2] = -1;
    group_number_timers[3] = -1;
    group_number_timers[4] = -1;
    group_number_timers[5] = -1;
    break;
  case 0xb8:
    group_number_timers[0] = 0;
    group_number_timers[1] = 0;
    group_number_timers[2] = 0;
    group_number_timers[3] = 0;
    group_number_timers[4] = 0;
    group_number_timers[5] = 0;
    break;
  case 0xb9:
    iVar16 = window_is_open(2);
    if (iVar16 == 0) {
      set_pointer_tool((short)DAT_0089c6ea,game_state.tribes + player_tribe);
    }
    else {
      toggle_encyclopaedia(0xffffffff);
    }
    break;
  case 0xba:
    iVar16 = window_is_open(2);
    if (iVar16 == 0) {
      toggle_encyclopaedia(1);
    }
    else if ((((arg_1 < DAT_005a21c6) || ((int)((uint)DAT_005a21ca + (int)DAT_005a21c6) < arg_1)) ||
             (arg_2 < DAT_005a21c8)) || ((int)((uint)DAT_005a21cc + (int)DAT_005a21c8) < arg_2)) {
      toggle_encyclopaedia(1);
    }
    break;
  case 0xbb:
    held_input_flags = held_input_flags | 0x400;
    break;
  case 0xbc:
    held_input_flags = held_input_flags & 0xfbff;
    break;
  case 0xbd:
    held_input_flags = held_input_flags | 0x800;
    break;
  case 0xbe:
    held_input_flags = held_input_flags & 0xf7ff;
    break;
  case 0xc5:
    if (DAT_0059ce08 == 0) {
      if ((PART(game_state,838239,1) & 1) == 0) {
        keep_building_tool_over_world_view();
        set_world_view_at_once
                  (CONCAT31((int3)(CONCAT22(extraout_var,draw_mode - 2) >> 8),
                            '\x01' - ((ushort)(draw_mode - 2) == 0)));
      }
    }
    else {
      DAT_0059ce08 = 0;
    }
    break;
  case 0xcb:
    update_palettes_5(1);
    break;
  case 0xcc:
    show_spells_tab();
    break;
  case 0xcd:
    show_buildings_tab();
    break;
  case 0xce:
    show_followers_tab();
  }
  if (bVar7) {
    return;
  }
  if ((session_flags & 2) != 0) {
    return;
  }
  switch(cmd) {
  case 0xf:
    if ((pointer_tool != 4) && (iVar16 = window_is_open(2), iVar16 == 0)) {
      if ((session_flags & 8) == 0) {
        change_display_setting(5,uVar22,0);
        return;
      }
      set_tribe_command(player_tribe,0x1d,0,0);
      return;
    }
    break;
  case 0x10:
    if ((pointer_tool != 4) && (iVar16 = window_is_open(2), iVar16 == 0)) {
      set_tribe_command(player_tribe,0x1f,0,0);
      return;
    }
    break;
  case 0x18:
    toggle_pointer_follow();
    return;
  case 0x26:
  case 0x27:
  case 0x28:
  case 0x29:
    change_display_setting(0xc,(short)cmd + -0x26,0);
    return;
  case 0x2a:
  case 0x2b:
    if ((PART(game_state,838239,1) & 1) == 0) {
      change_display_setting(0xf,0,(-(uint)(cmd == 0x2a) & 2) - 1);
      return;
    }
    break;
  case 0x59:
    if (-1 < DAT_0089c6a1) {
      PART(frame_330.local_320,0,4) = CONCAT22(PART(frame_330.local_320,2,2),(short)DAT_0089c6a1);
      iVar16 = (uint)frame_330.local_320;
      PART(frame_330.local_320,0,1) = (byte)DAT_0089c6a1;
      ((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v = SUB43(iVar16,1);
      PART(frame_330.local_320,0,4) = CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v,(byte)frame_330.local_320) & 0xfffffefe;
      frame_330.local_32c = (ushort)(byte)frame_330.local_320 << 8;
      frame_330.local_32a = (ushort)PART(frame_330.local_320,1,1) << 8;
      request_camera_focus(&frame_330.local_32c,0xffffffff,0);
      DAT_0089c6a1 = -1;
    }
    skip_flyby();
    return;
  case 0x5a:
    skip_reward_flight();
    return;
  case 0x5b:
    if (10 < game_state.turn) {
      if ((load_level_flags & 0x4000000) != 0) {
        leave_result();
        return;
      }
      level_flags_1 = level_flags_1 | 0x20;
      change_display_setting(8,0,1);
      if ((session_flags & 8) == 0) {
        change_display_setting(10,(short)player_tribe,1);
      }
      clear_pause_text();
      return;
    }
    break;
  case 0x5f:
    if ((session_flags & 8) != 0) {
      open_text_prompt(4,0);
      return;
    }
    break;
  case 0x60:
    set_follow_camera_mode(3,0,0);
    start_portrait_follow(0);
    return;
  case 0x61:
    if (game_state.tribes[player_tribe].people_by_model[8] != 0) {
      poVar24 = (T_object *)0x0;
      iVar16 = 0xfffffff;
      PART(frame_330.local_320,0,2) = game_state.tribes[player_tribe].camera_x;
      PART(frame_330.local_320,2,2) = game_state.tribes[player_tribe].camera_y;
      for (poVar19 = objects_active; poVar19 != (T_object *)0x0; poVar19 = poVar19->next) {
        if (((poVar19->class == 1) && (poVar19->model == 8)) &&
           ((poVar19->tribe == player_tribe &&
            (iVar17 = calc_distance_toroidal((short *)&frame_330.local_320,(short *)&poVar19->x),
            iVar17 < iVar16)))) {
          iVar16 = iVar17;
          poVar24 = poVar19;
        }
      }
      if (poVar24 != (T_object *)0x0) {
        set_follow_camera_mode(0,0,0);
        if (game_state.portrait_person != poVar24->id) {
          PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
          PART(game_state,838940,1) = 0;
          game_state.portrait_person = poVar24->id;
        }
        start_portrait_follow(0);
        return;
      }
    }
    break;
  case 0x62:
    set_tribe_command(tribe_num,0x68,0,0);
    return;
  case 0x67:
    if (DAT_0089ce43 != '\0') {
      bStack_338 = (byte)ground_cell;
      bStack_337 = (byte)(ground_cell >> 8);
      if (((bStack_338 & 0xfe) == 0xfe) || ((bStack_337 & 0xfe) == 0xfe)) {
        PART(frame_330.local_320,0,4) =
             (int)(&game_state.cells[0].height)
                  [((ground_cell & 0xfe) * 2 | ground_cell & 0xfe00) * 2];
        cVar13 = bStack_337 + 2;
        PART(frame_330.local_320,4,4) =
             (int)(&game_state.cells[0].height)
                  [((CONCAT11(cVar13,bStack_338) & 0xfe) * 2 | CONCAT11(cVar13,bStack_338) & 0xfe00)
                   * 2];
        cVar27 = bStack_338 + 2;
        frame_330.local_318 = (int)(&game_state.cells[0].height)
                         [((CONCAT11(cVar13,cVar27) & 0xfe) * 2 | CONCAT11(cVar13,cVar27) & 0xfe00)
                          * 2];
        frame_330.local_314 = (int)(&game_state.cells[0].height)
                         [((CONCAT11(bStack_337,cVar27) & 0xfe) * 2 |
                          CONCAT11(bStack_337,cVar27) & 0xfe00) * 2];
      }
      else {
        uVar28 = (ground_cell & 0xfe) * 2 | ground_cell & 0xfe00;
        PART(frame_330.local_320,0,4) = (int)(&game_state.cells[0].height)[uVar28 * 2];
        PART(frame_330.local_320,4,4) = (int)(&game_state.cells[0x80].height)[uVar28 * 2];
        frame_330.local_318 = (int)(&game_state.cells[0x81].height)[uVar28 * 2];
        frame_330.local_314 = (int)(&game_state.cells[1].height)[uVar28 * 2];
      }
      iVar16 = 0x400;
      piVar21 = (int *)&frame_330.local_320;
      do {
        if (*piVar21 < iVar16) {
          iVar16 = *piVar21;
        }
        piVar21 = piVar21 + 1;
      } while (piVar21 < frame_330.local_310);
      DAT_0089d160 = 0;
      DAT_0089c6e1 = (ushort)ground_cell;
      uVar18 = round_ground_height(iVar16);
      *(undefined4 *)&game_state.tribes[uVar22].field_0x9f1 = uVar18;
      set_pointer_tool(0xe,tribe);
      held_input_flags = held_input_flags | 0x10;
      return;
    }
    break;
  case 0x68:
    if (DAT_0089ce43 == '\0') {
      play_sound(0,0x25,1);
    }
    else {
      set_tribe_command(tribe_num,99,1,ground_cell);
    }
    DAT_0089c6e1 = 0xffff;
    set_pointer_tool(0,tribe);
    held_input_flags = held_input_flags & 0xffef;
    return;
  case 0x69:
    if (DAT_0089d160 == '\0') {
      if (DAT_0089ce43 == '\0') {
        play_sound(0,0x25,1);
      }
      else {
        set_tribe_command(tribe_num,100,0,ground_cell);
      }
    }
    DAT_0089c6e1 = 0xffff;
    set_pointer_tool(0,tribe);
    held_input_flags = held_input_flags & 0xffef;
    return;
  case 0x6a:
  case 0x6b:
    if (draw_mode != 2) {
      iVar16 = spell_ready_state(game_state.tribes + player_tribe,(int)(char)selected_spell);
      if (iVar16 != 3) {
        show_hint(0x200,0x24b);
        return;
      }
      if ((((byte)demo_flags & 0x10) != 0) && ((session_flags & 8) == 0)) {
        game_state.tribes[player_tribe].cast_cooldown = 2;
      }
      sky_shot_start(player_tribe * 0xc65 + 0x89d1c8,&frame_330.local_328);
      PART(frame_330.local_320,0,4) = CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v,frame_330.uStack_327) & 0xfffffffe;
      PART(frame_330.local_320,0,4) = CONCAT22(PART(frame_330.local_320,2,2),CONCAT11(PART(frame_330.local_326,1,1),(byte)frame_330.local_320)) & 0xfffffeff;
      if (hovered_person == 0) {
        uVar22 = (uint)hovered_model;
        if (((uVar22 != 0) && (object_by_id[uVar22]->class == 10)) &&
           (object_by_id[uVar22]->model == 0x10)) {
          uVar22 = 0;
        }
      }
      else {
        uVar22 = (uint)hovered_person;
      }
      uVar14 = (ushort)uVar22;
      local_334 = CONCAT22((PART(local_334,2,2) ^ (PART(local_334,2,2) ^ uVar14) & 0x7ff) & 0x7ff ^
                           (short)(char)selected_spell << 0xb,(wchar_t)frame_330.local_320);
      if (uVar22 == 0) {
        frame_330.local_330 = (*(uint32_t *)&target_point);
      }
      else {
        PART(frame_330.local_330,0,2) = object_by_id[uVar22]->x;
        PART(frame_330.local_330,2,2) = object_by_id[uVar22]->y;
      }
      uVar22 = frame_330.local_330;
      cVar13 = spell_would_work(selected_spell,&frame_330.local_330);
      if (cVar13 != '\0') {
        set_tribe_command(player_tribe,0x51,local_334,uVar22);
        pointer_mark_object = uVar14;
        if (uVar14 == 0) {
          pointer_mark_object = 0;
          PART(frame_330.local_320,0,4) = (*(uint32_t *)&target_point);
          PART(frame_330.local_320,4,4) = PART(frame_330.local_320,4,4) & 0xffff0000;
          poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
          if (poVar19 != (T_object *)0x0) {
            poVar19->height = poVar19->height + -0xa0;
            *(undefined2 *)&poVar19->field_0x6c = 4;
          }
        }
        pointer_mark_timer = 5;
        play_sound(0,0x6a,1);
        if (cmd != 0x6b) {
          set_pointer_tool(0,game_state.tribes + player_tribe);
          return;
        }
      }
    }
    break;
  case 0x6c:
    if (draw_mode != 2) {
      set_tribe_command(player_tribe,0x6f,0,0);
      set_pointer_tool(0,game_state.tribes + player_tribe);
      return;
    }
    break;
  case 0x6d:
    if ((draw_mode != 2) && (game_state.tribes[player_tribe].shaman != (T_person *)0x0)) {
      PART(frame_330.local_320,0,4) = (*(uint32_t *)&target_point);
      uVar22 = autocast_on();
      if ((held_input_flags & 0x800) != 0) {
        uVar22 = (uint)(uVar22 == 0);
      }
      uVar28 = (uint)(char)selected_spell;
      if (uVar22 != 0) {
        uVar28 = uVar28 + 0x80;
      }
      set_tribe_command(player_tribe,0x6e,uVar28,(uint)frame_330.local_320);
      pointer_mark_object = 0;
      PART(frame_330.local_320,0,4) = (*(uint32_t *)&target_point);
      PART(frame_330.local_320,4,4) = (uint)PART(frame_330.local_320,6,2) << 0x10;
      poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
      if (poVar19 != (T_object *)0x0) {
        poVar19->height = poVar19->height + -0xa0;
        *(undefined2 *)&poVar19->field_0x6c = 4;
      }
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      if (((keys_down[0x1d] == 0) || (keys_up[0x1d] != 0)) &&
         ((keys_down[0x9d] == 0 || (keys_up[0x9d] != 0)))) {
        set_pointer_tool(0,game_state.tribes + player_tribe);
        return;
      }
    }
    break;
  case 0x6e:
  case 0x6f:
    if (draw_mode == 2) {
      return;
    }
    bVar7 = true;
    PART(frame_330.local_320,0,4) = ground_cell;
    if (cmd == 0x6f) {
      held_input_flags = held_input_flags | 0x100;
    }
    else {
      held_input_flags = held_input_flags & 0xfeff;
    }
    uVar6 = (undefined1)((*(uint32_t *)&ground_point) >> 8);
    uVar11 = (undefined1)((*(uint32_t *)&ground_point) >> 0x18);
    if ((((PART(level_flags,2,1) & 1) == 0) || ((held_input_flags & 0x400) != 0)) ||
       (((held_input_flags & 0x800) != 0 &&
        (((keys_down[0x1d] != 0 && (keys_up[0x1d] == 0)) ||
         ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))))))) {
      if (pointer_tool == 0xc) {
        if ((ground_cell & 0x10000) != 0) {
          DAT_0089c6cb = 0;
          DAT_0089bb5d = (*(uint32_t *)&ground_point);
          sVar26 = 0x10;
          _DAT_0089bb59 = CONCAT11(uVar11,uVar6) & 0xfefe;
          DAT_0089bb5b = DAT_0089bb5b | 1;
          goto LAB_004ac840;
        }
      }
      else {
        poVar19 = (T_object *)0x0;
        if (((hovered_person != 0) &&
            (poVar24 = object_by_id[hovered_person], (poVar24->flags2 & 1) == 0)) &&
           (poVar24->class != 0)) {
          poVar19 = poVar24;
        }
        if (((poVar19 != (T_object *)0x0) && (poVar19->class == 1)) &&
           (poVar19->tribe == player_tribe)) {
          PART(DAT_0089bb5d,0,2) = poVar19->x;
          PART(DAT_0089bb5d,2,2) = poVar19->y;
          _DAT_0089bb59 = CONCAT11((char)(poVar19->y >> 8),(char)(poVar19->x >> 8));
          goto joined_r0x004ac817;
        }
      }
    }
    else {
      poVar19 = (T_object *)0x0;
      if (((hovered_person != 0) &&
          (poVar24 = object_by_id[hovered_person], (poVar24->flags2 & 1) == 0)) &&
         (poVar24->class != 0)) {
        poVar19 = poVar24;
      }
      if (((poVar19 == (T_object *)0x0) || (poVar19->class != 1)) || (poVar19->tribe != player_tribe))
      {
        if ((pointer_tool != 0xc) || ((ground_cell & 0x10000) == 0)) goto LAB_004ac848;
        DAT_0089c6cb = 0;
        DAT_0089bb5d = (*(uint32_t *)&ground_point);
        sVar26 = 0x10;
        _DAT_0089bb59 = CONCAT11(uVar11,uVar6) & 0xfefe;
        DAT_0089bb5b = DAT_0089bb5b | 1;
      }
      else {
        PART(DAT_0089bb5d,0,2) = poVar19->x;
        PART(DAT_0089bb5d,2,2) = poVar19->y;
        _DAT_0089bb59 = CONCAT11((char)(poVar19->y >> 8),(char)(poVar19->x >> 8));
joined_r0x004ac817:
        _DAT_0089bb59 = _DAT_0089bb59 & 0xfefe;
        DAT_0089c6cb = hovered_person;
        bVar3 = DAT_0089bb5b | 1;
        if (hovered_person != 0) {
          pointer_mark_object = hovered_person;
          DAT_0089bb5b = DAT_0089bb5b | 1;
          pointer_mark_timer = 5;
          DAT_0089c6cb = pointer_mark_object;
          play_sound(0,0x6a,1);
          bVar3 = DAT_0089bb5b;
        }
        DAT_0089bb5b = bVar3;
        sVar26 = 0xf;
      }
LAB_004ac840:
      bVar7 = false;
      set_pointer_tool(sVar26,tribe);
    }
LAB_004ac848:
    if ((bVar7) && (((uint)frame_330.local_320 & 0x10000) != 0)) {
      merge_camera_input(0x6a,(uint)((held_input_flags & 0x100) != 0),(*(uint32_t *)&ground_point));
      pointer_mark_object = 0;
      PART(frame_330.local_320,0,4) = (*(uint32_t *)&ground_point);
      PART(frame_330.local_320,4,4) = (uint)PART(frame_330.local_320,6,2) << 0x10;
      poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
      if (poVar19 != (T_object *)0x0) {
        poVar19->height = poVar19->height + -0xa0;
        *(undefined2 *)&poVar19->field_0x6c = 4;
      }
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      set_pointer_tool(9,tribe);
      return;
    }
    break;
  case 0x71:
    if (pointer_tool == 9) {
      merge_camera_input(0x6c,(uint)((held_input_flags & 0x100) != 0),(*(uint32_t *)&ground_point));
    }
    else {
      ppVar23 = frame_330.local_220;
      if (DAT_0089c6cb != 0) {
        ppVar23 = (T_person *)object_by_id[(short)DAT_0089c6cb];
      }
      if ((PART(level_flags,2,1) & 1) == 0) {
        if (((DAT_0089c6cb != 0) && (cVar13 = person_in_completed_tower(ppVar23), cVar13 == '\0'))
           && (ppVar23->vehicle == 0)) {
          set_tribe_command(player_tribe,0x2a,1,(int)(short)DAT_0089c6cb);
        }
      }
      else if (((DAT_0089c6cb != 0) && (cVar13 = person_in_completed_tower(ppVar23), cVar13 == '\0')
               ) && (ppVar23->vehicle == 0)) {
        set_tribe_command(player_tribe,0x7b,(uint)((held_input_flags & 0x100) != 0),
                          (int)(short)DAT_0089c6cb);
      }
    }
    DAT_0089c6cb = 0;
    pointer_tool = 0;
    return;
  case 0x72:
    iVar16 = window_is_open(2);
    if (((iVar16 == 0) && ((level_flags_1 & 0x20) == 0)) &&
       (cVar13 = inspect_under_pointer(1,1), cVar13 != '\0')) {
      held_input_flags = held_input_flags | 0xc0;
      return;
    }
    break;
  case 0x73:
    held_input_flags = held_input_flags & 0xff7f;
    return;
  case 0x74:
    uVar22 = ((*(uint32_t *)&target_cell_x) & 0xfe) * 2 | (*(uint32_t *)&target_cell_x) & 0xfe00;
    set_tribe_command(player_tribe,0x2b,(&game_state.cells[0].building)[uVar22 * 2] & 0x3ff,0);
    uVar14 = (&game_state.cells[0].building)[uVar22 * 2] & 0x3ff;
    if (uVar14 != 0) {
      pointer_mark_timer = 5;
      pointer_mark_object = uVar14;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0x75:
    set_tribe_command(player_tribe,0x60,(uint)hovered_model,0);
    if (hovered_model != 0) {
      pointer_mark_object = hovered_model;
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0x76:
    set_tribe_command(player_tribe,0x67,1,(uint)hovered_model);
    if (hovered_model != 0) {
      pointer_mark_object = hovered_model;
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0x77:
  case 0x78:
    bVar7 = false;
    bVar8 = false;
    bVar10 = true;
    bVar9 = false;
    PART(frame_330.local_320,0,4) = 0;
    if (((*(uint32_t *)&target_cell_x) & 0x10000) != 0) {
      iVar16 = (int)(char)preview_menu_entry;
      bVar3 = build_menu_models[iVar16 * 0x12];
      bVar2 = build_menu_models[iVar16 * 0x12 + 2];
      if (bVar3 == 0x11) {
        cVar13 = guard_post_allowed(ground_cell,uVar22,0);
        if (cVar13 == '\0') {
          bVar12 = guard_post_in_cell((ushort)ground_cell);
          if (bVar12 == 0) {
LAB_004acc59:
            bVar8 = true;
          }
          else {
            bVar7 = true;
          }
        }
      }
      else if ((session_flags & 0x200000) != 0) {
        cVar13 = own_unstarted_plan_in_way
                           (CONCAT22((short)((uint)(iVar16 * 2) >> 0x10),
                                     (ushort)ground_cell),CONCAT11(bVar2,bVar3),bVar2,
                            CONCAT31((int3)((uint)(iVar16 * 2) >> 8),player_tribe));
        if (cVar13 == '\0') goto LAB_004acc59;
        PART(frame_330.local_320,0,4) = 1;
      }
      if (bVar8) {
        warn_fixed_tooltip();
        play_sound(0,0x25,1);
      }
      else if (bVar7) {
        for (poVar19 = object_by_id
                       [(short)(&game_state.cells[0].first_object)
                               [(((*(uint32_t *)&target_cell_x) & 0xfe) * 2 | (*(uint32_t *)&target_cell_x) & 0xfe00) * 2]];
            poVar19 != (T_object *)0x0; poVar19 = object_by_id[poVar19->cell_next]) {
          if (((guard_post_preview != poVar19) && (poVar19->class == 10)) &&
             (poVar19->model == 0x10)) {
            delete_object(poVar19);
          }
        }
      }
      else if ((uint)frame_330.local_320 == 0) {
        bVar9 = true;
        if ((cmd != 0x78) && (bVar3 != 10)) {
          bVar10 = false;
        }
        play_sound(0,0x24,1);
        set_tribe_command(tribe_num,(-(ushort)(bVar3 == 0x11) & 0x54) + 0xe,
                          CONCAT12(1,CONCAT11(bVar2,bVar3)) & 0xffff,ground_cell);
      }
      else {
        set_tribe_command(player_tribe,0x69,(uint)CONCAT11(bVar2,bVar3),(*(uint32_t *)&target_cell_x));
      }
    }
    if (bVar9) {
      clear_placement_preview();
      clear_guard_post_preview();
    }
    if (!bVar10) {
      set_pointer_tool(0,game_state.tribes + player_tribe);
      return;
    }
    break;
  case 0x79:
    set_tribe_command(player_tribe,0x11,0,(*(uint32_t *)&target_cell_x));
    reset_tooltip();
    return;
  case 0x7a:
    poVar19 = (T_object *)0x0;
    if (((hovered_model != 0) && (poVar24 = object_by_id[hovered_model], (poVar24->flags2 & 1) == 0)
        ) && (poVar24->class != 0)) {
      poVar19 = poVar24;
    }
    if (((poVar19 != (T_object *)0x0) && (poVar19->class == 10)) && (poVar19->model == 0x10)) {
      delete_object(poVar19);
    }
    reset_tooltip();
    return;
  case 0x7b:
    pbVar1 = build_menu_models + (char)preview_menu_entry * 0x12 + 2;
    bVar3 = *pbVar1;
    *pbVar1 = bVar3 + 1;
    if ('\x03' < (char)(bVar3 + 1)) {
      *pbVar1 = 0;
    }
    play_sound(0,0x26,1);
    return;
  case 0x7c:
    clear_placement_preview();
    clear_guard_post_preview();
    set_pointer_tool(0,game_state.tribes + player_tribe);
    reset_tooltip();
    return;
  case 0x7d:
    cVar13 = person_in_completed_tower((T_person *)object_by_id[hovered_person]);
    if ((cVar13 == '\0') &&
       (set_tribe_command(player_tribe,0x2a,0,(uint)hovered_person), hovered_person != 0)) {
      pointer_mark_object = hovered_person;
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0x7e:
    if (draw_mode != 2) {
      uVar22 = stay_selected_on();
      if ((held_input_flags & 0x800) != 0) {
        uVar22 = (uint)(uVar22 == 0);
      }
      issue_click_order(0,'\x01' - (uVar22 == 0),
                        CONCAT11((char)(held_input_flags >> 8),
                                 '\x01' - ((held_input_flags & 0x400) == 0)) & 0x4ff);
      return;
    }
    break;
  case 0x7f:
    if (draw_mode != 2) {
      uVar22 = stay_selected_on();
      if ((held_input_flags & 0x800) != 0) {
        uVar22 = (uint)(uVar22 == 0);
      }
      issue_click_order(1,'\x01' - (uVar22 == 0),
                        CONCAT11((char)(held_input_flags >> 8),
                                 '\x01' - ((held_input_flags & 0x400) == 0)) & 0x4ff);
      return;
    }
    break;
  case 0x80:
    set_tribe_command(player_tribe,0x27,0,0);
    return;
  case 0x83:
    if (draw_mode != 2) {
      set_tribe_command(player_tribe,0x1e,0,0);
      empty_4199b0(&DAT_00895de6);
      return;
    }
    break;
  case 0x84:
  case 0x85:
  case 0x86:
  case 0x87:
  case 0x88:
  case 0x89:
    group_key(cVar13 + '}',0,0,0);
    return;
  case 0x8a:
  case 0x8b:
  case 0x8c:
  case 0x8d:
  case 0x8e:
  case 0x8f:
    uVar18 = 1;
    if (((keys_down[0x1d] != 0) && (keys_up[0x1d] == 0)) ||
       ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))) {
      uVar18 = 0;
    }
    group_key(cVar13 + 'w',1,0,uVar18);
    return;
  case 0x90:
  case 0x91:
  case 0x92:
  case 0x93:
  case 0x94:
  case 0x95:
    uVar18 = 1;
    if (((keys_down[0x1d] != 0) && (keys_up[0x1d] == 0)) ||
       ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))) {
      uVar18 = 0;
    }
    group_key(cVar13 + 'q',1,1,uVar18);
    return;
  case 0x96:
    iVar16 = (int)player_tribe;
    PART(frame_330.local_320,0,4) =
         CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v,(char)(game_state.tribes[iVar16].start_x >> 8)) & 0xfffffffe;
    uVar14 = CONCAT11((char)(game_state.tribes[iVar16].start_y >> 8),(byte)frame_330.local_320);
    PART(frame_330.local_320,0,4) = CONCAT22(PART(frame_330.local_320,2,2),uVar14) & 0xfffffeff;
    merge_camera_input(0x16,uVar14 & 0xfeff,(int)(short)game_state.tribes[iVar16].camera_angle);
    return;
  case 0x98:
    group_key(0,1,0,0);
    return;
  case 0xb2:
    building = (T_building *)object_by_id[hovered_model];
    if ((building != (T_building *)0x0) && (building->class == 2)) {
      set_tribe_command(player_tribe,0x40,(uint)((building->building_flags & 0x8000) == 0),
                        (uint)hovered_model);
      open_info_panel(building,(ushort *)0x0);
      if (hovered_model != 0) {
        pointer_mark_object = hovered_model;
        pointer_mark_timer = 5;
        play_sound(0,0x6a,1);
        return;
      }
    }
    break;
  case 0xb3:
    iVar16 = owned_swamp_at((*(uint32_t *)&target_cell_x) & 0xffff,uVar22);
    if (iVar16 != 0) {
      set_tribe_command(tribe_num,0x78,0,ground_cell);
      PART(frame_330.local_320,0,4) = (*(uint32_t *)&target_cell_x) & 0xfffe;
      uVar14 = (ushort)(uint)frame_330.local_320;
      PART(frame_330.local_320,1,1) = (byte)((uint)frame_330.local_320 >> 8) & 0xfe;
      frame_330.local_32c = ((uVar14 & 0xff) + 1) * 0x100;
      frame_330.local_32a = (PART(frame_330.local_320,1,1) + 1) * 0x100;
      pointer_mark_object = 0;
      PART(frame_330.local_320,0,4) = CONCAT22(frame_330.local_32a,frame_330.local_32c);
      PART(frame_330.local_320,4,4) = (uint)PART(frame_330.local_320,6,2) << 0x10;
      poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
      if (poVar19 != (T_object *)0x0) {
        poVar19->height = poVar19->height + -0xa0;
        *(undefined2 *)&poVar19->field_0x6c = 4;
      }
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0xbf:
    set_tribe_command(player_tribe,0x7c,0,0);
    show_status_text(DAT_00973020,0x10,player_tribe,0);
    DAT_0089c6a1 = 0xffffffff;
    return;
  case 0xc0:
    set_tribe_command(tribe_num,0x7e,0,0);
    return;
  case 0xc1:
    uVar28 = 0;
    uVar22 = stay_selected_on();
    set_tribe_command(tribe_num,0x82,uVar22,uVar28);
    return;
  case 0xc2:
  case 0xc3:
    cVar13 = cursor_in_shaping_range();
    if (cVar13 != '\0') {
      ((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v = (undefined3)(ground_cell >> 8);
      PART(frame_330.local_320,0,4) =
           CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v,(char)((ushort)pointer_point.x >> 8) + '\x01') & 0xfffffffe;
      PART(frame_330.local_320,0,4) =
           CONCAT22(PART(frame_330.local_320,2,2),
                    CONCAT11((char)((ushort)pointer_point.y >> 8) + '\x01',(byte)frame_330.local_320)) &
           0xfffffeff;
      set_tribe_command(tribe_num,0x85,(uint)(cmd == 0xc3),(uint)frame_330.local_320);
      pointer_mark_object = 0;
      PART(frame_330.local_320,0,4) = CONCAT22(pointer_point.y,pointer_point.x);
      PART(frame_330.local_320,4,4) = (uint)PART(frame_330.local_320,6,2) << 0x10;
      poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
      if (poVar19 != (T_object *)0x0) {
        poVar19->height = poVar19->height + -0xa0;
        *(undefined2 *)&poVar19->field_0x6c = 4;
      }
      pointer_mark_timer = 5;
      play_sound(0,0x6a,1);
      return;
    }
    break;
  case 0xc4:
    iVar16 = spell_ready_state(game_state.tribes + player_tribe,(int)(char)selected_spell);
    if (iVar16 != 3) {
      return;
    }
    sky_shot_start(player_tribe * 0xc65 + 0x89d1c8,&frame_330.local_328);
    PART(frame_330.local_320,0,4) = CONCAT31(((B3 *)((uint8_t *)&(frame_330.local_320) + 1))->v,frame_330.uStack_327) & 0xfffffffe;
    PART(frame_330.local_320,0,4) = CONCAT22(PART(frame_330.local_320,2,2),CONCAT11(PART(frame_330.local_326,1,1),(byte)frame_330.local_320)) & 0xfffffeff;
    local_334 = CONCAT22(PART(local_334,2,2) & 0x7ff ^ (short)(char)selected_spell << 0xb,
                         (wchar_t)frame_330.local_320);
    uVar22 = (uint)hovered_person;
    if (uVar22 == 0) {
      uVar22 = (uint)hovered_model;
      if ((uVar22 == 0) ||
         ((object_by_id[uVar22]->class == 10 && (object_by_id[uVar22]->model == 0x10)))) {
        uVar22 = 0;
      }
      if (uVar22 == 0) {
        frame_330.local_330 = (*(uint32_t *)&target_point);
        goto LAB_004ad512;
      }
    }
    PART(frame_330.local_330,0,2) = object_by_id[uVar22]->x;
    PART(frame_330.local_330,2,2) = object_by_id[uVar22]->y;
LAB_004ad512:
    uVar28 = frame_330.local_330;
    pointer_mark_object = (ushort)uVar22;
    if (pointer_mark_object == 0) {
      pointer_mark_object = 0;
      PART(frame_330.local_320,0,4) = frame_330.local_330;
      PART(frame_330.local_320,4,4) = PART(frame_330.local_320,4,4) & 0xffff0000;
      poVar19 = create_secondary_object(7,0x3d,player_tribe,(T_position *)&frame_330.local_320);
      if (poVar19 != (T_object *)0x0) {
        poVar19->height = poVar19->height + -0xa0;
        *(undefined2 *)&poVar19->field_0x6c = 4;
      }
    }
    pointer_mark_timer = 5;
    play_sound(0,0x6a,1);
    set_tribe_command(tribe_num,0x84,local_334,uVar28);
    return;
  case 0xc6:
    session_flags_2 = session_flags_2 ^ 2;
  }
  return;
}
