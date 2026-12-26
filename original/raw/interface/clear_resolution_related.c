#include "flights.h"

// 00480e70
/* Stop everything that flies to the control panel */
void clear_resolution_related(void)
{
  arrival_light.active = 0;
  reward_light.active = 0;
  arrival_picture.active = 0;
  SHOWN(&arrival_picture) = 0;
  reward_sparkles.active = 0;
  building_reward_flight.active = 0;
  spell_reward_flight.active = 0;
  release_frame_limit(4);
}
