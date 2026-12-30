#include "../original.h"

// 0047c350
/* Store, pick or jump to a numbered group */

void group_key(byte param_1,char param_2,char param_3,byte param_4)

{
  T_person *ppVar1;
  bool bVar2;

  if (param_2 == '\0') {
    set_tribe_command(player_tribe,0x46,(int)(char)param_1,0);
    goto LAB_0047c4a5;
  }
  set_tribe_command(player_tribe,0x47,(int)(char)param_1,(uint)param_4);
  if (param_3 != '\0') {
    bVar2 = false;
    for (ppVar1 = game_state.tribes[player_tribe].people; ppVar1 != (T_person *)0x0;
        ppVar1 = (T_person *)ppVar1->next_in_list) {
      if ((ppVar1->selection_flags & '\x01' << (param_1 & 0x1f)) != 0) {
        bVar2 = true;
        break;
      }
    }
    if (bVar2) {
      request_camera_focus(&ppVar1->x,0xffffffff,0);
      open_held_info_panel(ppVar1,0);
    }
  }
LAB_0047c4a5:
  if (('\0' < (char)param_1) && ((&combat_mood)[(char)param_1] != 0xff)) {
    (&combat_mood)[(char)param_1] = 6;
  }
  return;
}
