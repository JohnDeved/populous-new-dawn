#include "panels.h"

// 0040ab50
/* State of a building button from the three building masks of the player: 0 not available, 1 and 2
   available, 3 once. Always 0 for guard posts in the tutorial */
char building_button_state(byte model)
{
  const T_tribe_profile *profile = &game_state.profiles[player_tribe];
  uint32_t bit = 1u << (model & 31);
  if (model == 0x11 && load_level_flags & 0x4000000) return 0;
  if (profile->buildings_single_use & bit) return 3;
  return profile->buildings & bit ? 1 : profile->buildings_extra & bit ? 2 : 0;
}
