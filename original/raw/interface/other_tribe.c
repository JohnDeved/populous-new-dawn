#include "panels.h"

// 004a25b0
/* Number of the first, second or third tribe that is not the player */
uint8_t other_tribe(uint8_t place)
{
  uint8_t tribe = 0;
  for (int passed = tribe != player_tribe; passed < place; passed += tribe != player_tribe) tribe++;
  return tribe;
}
