#include "../original.h"

// 00448fa0
/* Stop the flyby and unlock input, if one is running */

void cancel_flyby(void)

{
  undefined1 *puVar1;

  if ((PART(game_state,838239,1) & 1) != 0) {
    PART(game_state,838239,1) = PART(game_state,838239,1) & 0xfe;
    release_frame_limit(1);
    puVar1 = &game_state.tribes[player_tribe].field_0x34;
    if (*(short *)puVar1 != 0) {
      *(undefined2 *)puVar1 = 0;
      change_display_setting(0xc,0,0);
    }
    unlock_input(0x40);
  }
  return;
}
