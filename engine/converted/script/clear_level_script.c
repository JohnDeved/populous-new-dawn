#include "../original.h"

// 00492be0
/* Write an empty script: 12, begin, end, end of script */

void clear_level_script(int tribe_num)

{
  game_state.scripts[tribe_num].codes[0] = 0xc;
  game_state.scripts[tribe_num].codes[1] = 0x3eb;
  game_state.scripts[tribe_num].codes[2] = 0x3ec;
  game_state.scripts[tribe_num].codes[3] = 0x3fb;
  return;
}
