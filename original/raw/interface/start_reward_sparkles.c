#include "flights.h"

// 00481490
/* Set up the sparkles where a building or spell begins its flight. This clears the number of the
   reward that the building flight looks up later */
void start_reward_sparkles(T_object *reward)
{
  T_mana_flight *flight = &reward_sparkles;
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  show_panel_to_player();
  reward_flight_start_point(&flight->x, reward);
  PLAN(flight, STEP(0, 0), STEP(7, 1), STEP(8, 20));
  flight->colour = 100;
  flight->colour_changes = 1;
  flight->colours[0] = (T_colour_change){8, 14, 0};
}
