#include "../original.h"

// 004a1680
/* Count only people near the camera */

void toggle_nearby_count(void)

{
  if ((game_state.tribes[player_tribe].flags & 0x80) != 0) {
    play_sound(0,0x6f,1);
    set_tribe_command(player_tribe,0x5f,0,0);
    return;
  }
  play_sound(0,0x6e,1);
  set_tribe_command(player_tribe,0x5f,1,0);
  return;
}
