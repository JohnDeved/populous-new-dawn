#include "../original.h"

// 00401090
/* Set the sun back to its default direction and rebuild the sunlight tables */

void reset_sun_direction(void)

{
  game_state.sun_direction[0] = 0x93;
  game_state.sun_direction[2] = 0x93;
  game_state.sun_direction[1] = 0x93;
  build_sunlight_tables();
  return;
}
