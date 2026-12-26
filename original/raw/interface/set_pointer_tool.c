#include "../original.h"

// 0047a550
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Change what the pointer does (0089c6e7) and its cursor picture */

void set_pointer_tool(short param_1,T_tribe *tribe)

{
  char cVar1;
  short sVar2;
  int iVar3;
  void *pvVar4;
  int iVar5;
  undefined4 *puVar6;

  sVar2 = (short)(char)pointer_tool;
  if (tribe->index != player_tribe) {
    return;
  }
  if ((param_1 == 0) && (iVar3 = count_selected_people(tribe), 0 < iVar3)) {
    param_1 = 0xc;
  }
  if (sVar2 == param_1) {
    return;
  }
  pointer_tool = (byte)param_1;
  _DAT_0089c6b9 = 0;
  DAT_0089c6e8 = 0;
  switch(param_1) {
  case 0:
  case 7:
    preview_cell = 0;
    if (sVar2 == 8) {
      move_mouse_pointer((int)DAT_00895ddc,(int)DAT_00895dde);
      preview_cell = 0;
      (*(uint32_t *)&target_cell_x) = DAT_00895dd8;
    }
    break;
  case 6:
  case 8:
    PART(preview_menu_entry,2,1) = 5;
    break;
  case 10:
    if (sVar2 != 0xb) {
      load_level_flags = load_level_flags | 0x20000;
      DAT_00895e9c = 1;
    }
    break;
  case 0xb:
    DAT_00895e76 = (short)screen_coord_3_x;
    load_level_flags = load_level_flags & 0xfffdffff;
    DAT_00895e78 = (short)screen_coord_3_y;
    move_mouse_pointer((int)((short)screen_width / 2),(int)((short)screen_height / 2));
    break;
  case 0xc:
    iVar3 = count_selected_people(tribe);
    if (iVar3 == 0) {
      pointer_tool = 0;
    }
    else {
      play_sound(0,0x62,1);
      puVar6 = &DAT_00895df6;
      for (iVar5 = 0x20; iVar5 != 0; iVar5 = iVar5 + -1) {
        *puVar6 = 0;
        puVar6 = puVar6 + 1;
      }
      empty_438720();
      store_camera_position(&DAT_00895de6);
      load_level_flags = load_level_flags | 0x20000;
      DAT_00895e9c = 1;
      update_click_context(1);
      if (((iVar3 == 1) && (tribe->shaman != (T_person *)0x0)) &&
         ((tribe->shaman->selection_flags & 0x80) != 0)) {
        show_spells_tab();
      }
    }
  }
  if ((param_1 != 0) && (param_1 != 0xc)) {
    PART(game_state,838940,1) = 0;
    PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
  }
  if (middle_drag == 0) {
    if ((((byte)game_state.game_flags & 0x20) == 0) || ((PART(held_input_flags,1,1) & 8) == 0)) {
      switch(pointer_tool) {
      case 10:
      case 0xc:
        cVar1 = order_pointer;
        break;
      default:
        cVar1 = '\x0e';
        break;
      case 0xd:
        cVar1 = ((byte)frame_counter & 3) + 0x1e;
        break;
      case 0x11:
        cVar1 = '\r';
      }
    }
    else {
      cVar1 = '\x1b';
    }
  }
  else {
    cVar1 = '\x01';
  }
  if (cVar1 == '\0') {
    if (current_frame_buffer == '\0') goto LAB_0047a7c0;
    current_frame_buffer = '\0';
    pvVar4 = (void *)0x0;
  }
  else {
    if (current_frame_buffer == cVar1) goto LAB_0047a7c0;
    pvVar4 = (void *)(cVar1 * 8 + point_0_end);
    current_frame_buffer = cVar1;
  }
  update_screen_2(pvVar4,0,0);
LAB_0047a7c0:
  switch(sVar2) {
  case 7:
    clear_placement_preview();
    clear_guard_post_preview();
    preview_cell = 0;
    return;
  case 10:
  case 0xc:
    load_level_flags = load_level_flags & 0xfffbffef;
    return;
  case 0xb:
    move_mouse_pointer((int)DAT_00895e76,(int)DAT_00895e78);
    return;
  case 0xd:
    selected_spell = 0xff;
    close_open_tab();
  }
  return;
}
