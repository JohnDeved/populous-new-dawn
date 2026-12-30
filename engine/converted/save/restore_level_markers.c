#include "../original.h"

// 004f2760
/* Copy the script markers from the loaded game state back into the level header */
void restore_level_markers(void)
{
  for (int i = 0; i < 256; i++) level_header.markers[i] = game_state.markers[i];
}
