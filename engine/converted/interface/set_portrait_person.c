#include "../original.h"

// 00442480
/* Make a person the portrait person and stop following the previous one */

void set_portrait_person(int param_1)

{
  if (game_state.portrait_person != *(ushort *)(param_1 + 0x24)) {
    PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
    PART(game_state,838940,1) = 0;
    game_state.portrait_person = *(ushort *)(param_1 + 0x24);
  }
  return;
}
