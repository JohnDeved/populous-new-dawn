#include "flights.h"

SMALL void step_arrival_picture(void)
{
  T_arrival_picture *picture = &arrival_picture;
  SHOWN(picture) = picture->active ? picture->picture + picture->frame : 0;
  SHOWN_PLACE(picture) = PART(*picture, 0, 4);
  if (!picture->active) return;
  if (--picture->life < 1) picture->active = 0;
  else if (++picture->frame >= picture->frames) picture->frame = 0;
}

// 00480ea0
/* Advance all reward flights, once per frame: first the light behind the control panel, then the
   others in front of it */
void step_reward_flights(char behind)
{
  if (behind) {
    if (reward_light.active && step_light(&reward_light)) reward_light.active = 0;
    return;
  }
  if (arrival_light.active && step_light(&arrival_light)) arrival_light.active = 0;
  step_arrival_picture();
  if (reward_sparkles.active && step_mana_reward_flight(&reward_sparkles)) reward_sparkles.active = 0;
  if (building_reward_flight.active && step_building_reward_flight(&building_reward_flight))
    building_reward_flight.active = 0;
  if (spell_reward_flight.active && step_spell_reward_flight(&spell_reward_flight)) spell_reward_flight.active = 0;
  if (reward_sparkles.active || building_reward_flight.active || spell_reward_flight.active) request_frame_limit(4);
  else release_frame_limit(4);
}
