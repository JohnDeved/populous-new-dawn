#include "../original.h"

// 0041b4f0
/* Ask for the star map after a result */

void leave_result(void)

{
  if ((session_flags & 8) == 0) {
    load_level_flags = load_level_flags | 0x8000000;
    set_tribe_command(player_tribe,0x4a,0x36,0);
    return;
  }
  session_flags = session_flags | 0x20;
  return;
}
