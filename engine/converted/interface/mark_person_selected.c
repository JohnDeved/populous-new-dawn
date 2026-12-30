#include "../original.h"

// 004458d0
/* Select or deselect one person; an own selected person also becomes the portrait person */

void mark_person_selected(int param_1,char param_2,byte param_3)

{
  if (param_2 == '\0') {
    *(uint *)(param_1 + 0x14) = *(uint *)(param_1 + 0x14) & 0xffffff7f;
    *(byte *)(param_1 + 0x7a) = *(byte *)(param_1 + 0x7a) & 0x7f;
  }
  else {
    *(byte *)(param_1 + 0x7a) = *(byte *)(param_1 + 0x7a) | 0x80;
    if ((param_3 & 4) == 0) {
      *(uint *)(param_1 + 0x14) = *(uint *)(param_1 + 0x14) & 0xefffffff;
    }
    else {
      *(uint *)(param_1 + 0x14) = *(uint *)(param_1 + 0x14) | 0x10000000;
    }
    if ((*(sbyte *)(param_1 + 0x2f) == player_tribe) &&
       (game_state.portrait_person != *(ushort *)(param_1 + 0x24))) {
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      game_state.portrait_person = *(ushort *)(param_1 + 0x24);
      PART(game_state,838940,1) = 0;
      return;
    }
  }
  return;
}
