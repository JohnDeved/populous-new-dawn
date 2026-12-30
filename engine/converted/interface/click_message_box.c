#include "../original.h"

// 004af780
/* Buttons of the message box: close, save, menu, delete */

void click_message_box(short param_1,short param_2)

{
  bool bVar1;
  char cVar2;
  int *piVar3;
  int iVar4;
  wchar_t *_Format;
  undefined4 uVar5;
  undefined1 local_100 [256];

  bVar1 = false;
  iVar4 = 0;
  if (0 < message_box_buttons) {
    piVar3 = &message_box_places;
    do {
      if ((((*piVar3 <= (int)param_1) && ((int)param_1 <= piVar3[2])) && (piVar3[1] <= (int)param_2)
          ) && ((int)param_2 <= piVar3[3])) {
        bVar1 = true;
        local_100[0] = (&DAT_0089bbef)[iVar4];
        break;
      }
      piVar3 = piVar3 + 4;
      iVar4 = iVar4 + 1;
    } while (iVar4 < message_box_buttons);
  }
  if (!bVar1) {
    if ((message_box_tab != -1) &&
       (cVar2 = pointer_on_message_tab(message_box_tab,param_1,param_2), cVar2 != '\0')) {
      bVar1 = true;
      local_100[0] = 0;
      press_message_tab(message_box_tab);
    }
    if (!bVar1) {
      return;
    }
  }
  play_sound(0,0x6a,1);
  switch(local_100[0]) {
  case 0:
    message_box_state = 0;
    DAT_0089bb83 = '\x01';
    if (message_box_tab != -1) {
      close_message(message_box_tab);
    }
    change_display_setting(10,(short)player_tribe,0);
    unlock_input(0x10);
    if (DAT_0089bb87 != '\0') {
      message_box_state = 4;
    }
    if (DAT_0089bb83 == '\x02') {
      message_box_state = 0;
      process_cmd(0x9b,0,0);
      return;
    }
    break;
  case 1:
    if (((byte)session_flags & 8) == 0) {
      cVar2 = write_gam0_dat_ver(0);
      if (cVar2 == '\0') {
        _Format = u__s___s_005cdc08;
        uVar5 = DAT_00972f38;
      }
      else {
        _Format = u__s___s_005cdc18;
        uVar5 = DAT_00972f34;
      }
      _swprintf((wchar_t *)local_100,_Format,DAT_00972f40,uVar5);
      show_status_text((wchar16 *)local_100,0x10,-1,0);
      return;
    }
    break;
  case 2:
    message_box_state = 0;
    DAT_0089bb83 = '\x02';
    if (message_box_tab != -1) {
      close_message(message_box_tab);
    }
    change_display_setting(10,(short)player_tribe,0);
    unlock_input(0x10);
    if (DAT_0089bb87 != '\0') {
      message_box_state = 4;
    }
    if (DAT_0089bb83 == '\x02') {
      message_box_state = 0;
      process_cmd(0x9b,0,0);
      return;
    }
    break;
  case 3:
    message_box_state = 0;
    DAT_0089bb83 = '\x03';
    if (message_box_tab != -1) {
      iVar4 = (int)message_box_tab;
      messages[message_box_tab].flags = messages[message_box_tab].flags | 0x200;
      close_message(iVar4);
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
  return;
}
