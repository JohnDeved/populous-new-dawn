#include "flights.h"

// 00481550
/* A reward of the player leaves the world for the control panel */
void start_reward_flight(T_object *reward)
{
  int kind = PART(*reward, 0x7c, 1);
  if (kind != 2 && kind != 11) {
    start_mana_reward_flight(reward);
    return;
  }
  if (kind == 2) start_building_reward_flight(reward);
  else start_spell_reward_flight(reward);
  start_reward_sparkles(reward);
}
