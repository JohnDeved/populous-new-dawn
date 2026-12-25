#include "flights.h"

// 004841b0
/* Set up the flight of a spell reward */
void start_spell_reward_flight(T_object *reward)
{
  T_spell_flight *flight = &spell_reward_flight;
  int32_t place[4];
  play_sliding(0x71);
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  show_panel_to_player();
  flight->spell = PART(*reward, 0x74, 1);
  reward_flight_start_point(&flight->x, reward);
  show_spells_tab();
  middle_of(flight->target, spell_button_place(place, flight->spell));
  flight->reward = reward->id;
  if (demo_flags & 8) change_display_setting(8, 0, 1);
  PLAN(flight, STEP(0, 0), STEP(1, 1), STEP(3, 0xa0), STEP(4, 4), STEP(5, 0xa0));
}
