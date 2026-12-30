#include "../original.h"

// 0041c9b0
void set_player_result(char param_1)

{
  uint uVar1;

  uVar1 = session_flags;
  session_flags = session_flags & 0xf9ffffff;
  if (param_1 != '\0') {
    session_flags = session_flags | 0x2000000;
    unlock_input(1);
    return;
  }
  session_flags = session_flags | 0x4000000;
  if ((uVar1 & 8) != 0) {
    reveal_cells(1,0);
  }
  unlock_input(1);
  return;
}
