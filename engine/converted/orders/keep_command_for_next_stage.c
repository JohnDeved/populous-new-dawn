#include "../original.h"

// 004386d0
/* After a staged order offer the same command again */

void keep_command_for_next_stage(void)

{
  click_choice = 0;
  DAT_00895e9c = 1;
  click_choices[0] =
       *(byte *)(player_tribe * 0xc65 + 0x89da89 + game_state.tribes[player_tribe].staged_count * 10
                );
  return;
}
