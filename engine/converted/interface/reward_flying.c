#include "pointed.h"

// 004ff510
/* Condition: a spell or mana flies to the control panel */
int reward_flying(void)
{
  return reward_sparkles.active || spell_reward_flight.active;
}
