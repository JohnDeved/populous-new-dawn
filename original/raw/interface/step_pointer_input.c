#include "../original.h"

// 004adbb0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Screen edge scrolling, middle mouse drag and the pointer tool, once per frame */

void step_pointer_input(void)

{
  T_object *poVar1;
  sbyte tribe_num;
  ushort cmd;
  uint *puVar2;
  int iVar3;
  DWORD DVar4;
  int iVar5;
  T_object *poVar6;
  int iVar7;
  undefined4 uVar8;
  uint uVar9;

  tribe_num = player_tribe;
  iVar7 = (int)player_tribe;
  puVar2 = (uint *)pointer_position();
  if (((((PART(session_flags,2,1) & 8) == 0) && (DAT_0098e910 == '\0')) &&
      ((PART(level_flags_1,3,1) & 0x80) == 0)) && (iVar3 = window_is_open(2), iVar3 == 0)) {
    if ((int)*puVar2 < 1) {
      uVar9 = 4;
LAB_004adc21:
      merge_camera_input(2,uVar9,0);
    }
    else if ((short)screen_width + -1 <= (int)*puVar2) {
      uVar9 = 8;
      goto LAB_004adc21;
    }
    if ((int)puVar2[1] < 1) {
      uVar9 = 1;
    }
    else {
      if ((int)puVar2[1] < (short)screen_height + -1) goto LAB_004adc52;
      uVar9 = 2;
    }
    merge_camera_input(2,uVar9,0);
  }
LAB_004adc52:
  screen_coord_3_x = *puVar2;
  screen_coord_3_y = puVar2[1];
  if (DAT_0098e910 == '\x01') {
    DAT_0089bc17 = 0;
    cancel_flyby();
    start_camera_spin(0);
    PART(game_state,838940,1) = 0;
    PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
    iVar5 = *puVar2 - _DAT_0098e911;
    iVar3 = scroll_speed * 8 + 0x78;
    if (iVar3 < 0) {
      iVar3 = 0;
    }
    if (0xff < iVar3) {
      iVar3 = 0xff;
    }
    move_camera_forward((puVar2[1] - _DAT_0098e915) * 0xc,iVar3);
    move_camera_sideways(iVar5 * 0xc,iVar3);
    middle_drag_x = (undefined2)*puVar2;
    middle_drag_y = (undefined2)puVar2[1];
    _DAT_0098e911 = *puVar2;
    _DAT_0098e915 = puVar2[1];
  }
  else if (DAT_0098e910 == '\x02') {
    DAT_0089bc17 = 0;
    DAT_0089ce35 = 0;
    start_camera_spin(0);
    set_follow_camera_mode(0,0,0);
    middle_drag_x = (undefined2)*puVar2;
    iVar5 = *puVar2 - _DAT_0098e911;
    middle_drag_y = (undefined2)puVar2[1];
    _DAT_0098e911 = *puVar2;
    iVar3 = scroll_speed * 8 + 0x78;
    _DAT_0098e915 = puVar2[1];
    if (iVar3 < 0) {
      iVar3 = 0;
    }
    if (0xff < iVar3) {
      iVar3 = 0xff;
    }
    turn_camera(iVar5,iVar3);
  }
  switch(pointer_tool) {
  case 4:
    if ((frame_counter == DAT_0089c6ad) || (DVar4 = GetTickCount(), DVar4 < DAT_005cdb74)) break;
    if (keys_held[0xcb] == 0) {
      if (keys_held[0xcd] != 0) {
        uVar8 = 0xcd;
        goto LAB_004ade20;
      }
      if (keys_held[0xd3] != 0) {
        uVar8 = 0xd3;
        goto LAB_004ade20;
      }
      if (keys_held[0xe] != 0) {
        uVar8 = 0xe;
        goto LAB_004ade20;
      }
    }
    else {
      uVar8 = 0xcb;
LAB_004ade20:
      prompt_key(uVar8,0,1);
    }
    DAT_005cdb74 = DVar4 + 0x32;
    break;
  case 9:
    if (((byte)level_flags & 1) == 0) {
      merge_camera_input(0x6b,0,(*(uint32_t *)&ground_point));
    }
    else {
      set_tribe_command(player_tribe,0x24,0,ground_cell);
    }
    break;
  case 0xc:
    if (((int)game_state.tribes[player_tribe].commanded_count < 1) &&
       ((int)game_state.tribes[player_tribe].selected_count < 1)) {
      set_tribe_command(player_tribe,0x1e,0,0);
    }
    break;
  case 0xe:
    if (DAT_0089ce43 == '\0') {
      play_sound(0,0x25,1);
    }
    else if (((byte)level_flags & 0x80) == 0) {
      if (-1 < (short)DAT_0089c6e1) {
        if ((int)(short)DAT_0089c6e1 != (ground_cell & 0xffff)) {
          DAT_0089d160 = '\x01';
        }
        if (DAT_0089d160 != '\0') {
          set_tribe_command(tribe_num,0x65,*(uint *)&game_state.tribes[iVar7].field_0x9f1,
                            ground_cell);
        }
      }
    }
    else if (DAT_0089ce43 != '\0') {
      if (((keys_down[0xf0] != 0) && (keys_up[0xf0] == 0)) ||
         (cmd = 99, (_DAT_00899d7b & 1 << (DAT_0089cf07 & 0x1f)) != 0)) {
        cmd = 100;
      }
      set_tribe_command(tribe_num,cmd,0,ground_cell);
    }
    break;
  case 0xf:
    poVar6 = (T_object *)0x0;
    if (((DAT_0089c6cb != 0) && (poVar1 = object_by_id[DAT_0089c6cb], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar6 = poVar1;
    }
    if (poVar6 == (T_object *)0x0) {
      DAT_0089c6cb = 0;
    }
    if ((DAT_0089c6cb != 0) && ((int)(short)DAT_0089c6cb == (uint)hovered_person)) break;
    goto LAB_004ae052;
  case 0x10:
    if ((ground_cell & 0x10000) == 0) break;
    uVar9 = (int)(short)ground_point - (int)(short)DAT_0089bb5d >> 0x1f;
    iVar3 = ((int)(short)ground_point - (int)(short)DAT_0089bb5d ^ uVar9) - uVar9;
    if (0x7fff < iVar3) {
      iVar3 = 0xffff - iVar3;
    }
    if (iVar3 < 0x101) {
      uVar9 = (int)_DAT_0087cae0 - (int)(short)PART(DAT_0089bb5d,2,2) >> 0x1f;
      iVar3 = ((int)_DAT_0087cae0 - (int)(short)PART(DAT_0089bb5d,2,2) ^ uVar9) - uVar9;
      if (0x7fff < iVar3) {
        iVar3 = 0xffff - iVar3;
      }
      if (iVar3 < 0x101) break;
    }
LAB_004ae052:
    merge_camera_input(0x6a,(uint)((held_input_flags & 0x100) != 0),DAT_0089bb5d);
    set_pointer_tool(9,game_state.tribes + iVar7);
  }
  keep_pointer_on_person();
  if ((((held_input_flags & 0x40) != 0) &&
      (inspect_under_pointer(0,0), (held_input_flags & 0x80) == 0)) &&
     ((DAT_0089c6cd == 0 ||
      (((uint)hovered_person != (int)(short)DAT_0089c6cd && ((uint)hovered_model != (int)(short)DAT_0089c6cd))))))
  {
    held_input_flags = held_input_flags & 0xffbf;
  }
  if ((held_input_flags & 1) != 0) {
    set_tribe_command(player_tribe,0x17,(int)DAT_00895d9a,0);
  }
  if (((keys_down[2] != 0) && (keys_up[2] == 0)) && (group_number_timers[0] != -1)) {
    group_number_timers[0] = 6;
  }
  if (((keys_down[3] != 0) && (keys_up[3] == 0)) && (group_number_timers[1] != -1)) {
    group_number_timers[1] = 6;
  }
  if (((keys_down[4] != 0) && (keys_up[4] == 0)) && (group_number_timers[2] != -1)) {
    group_number_timers[2] = 6;
  }
  if (((keys_down[5] != 0) && (keys_up[5] == 0)) && (group_number_timers[3] != -1)) {
    group_number_timers[3] = 6;
  }
  if (((keys_down[6] != 0) && (keys_up[6] == 0)) && (group_number_timers[4] != -1)) {
    group_number_timers[4] = 6;
  }
  if (((keys_down[7] != 0) && (keys_up[7] == 0)) && (group_number_timers[5] != -1)) {
    group_number_timers[5] = 6;
  }
  return;
}
