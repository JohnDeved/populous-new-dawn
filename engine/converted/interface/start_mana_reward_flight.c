#include "flights.h"

// 004815a0
/* Set up the flight of a mana reward to the control panel */
void start_mana_reward_flight(T_object *reward)
{
  T_mana_flight *flight = &reward_sparkles;
  int32_t place[4];
  play_sliding(0x71);
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  show_panel_to_player();
  flight->reward = reward->id;
  int visible = reward_flight_start_point(&flight->x, reward);
  flight->to = player_tribe;
  middle_of(flight->target, building_button_place(place, 41));
  flight->sway_direction = 1;
  flight->colour = 100;
  if (visible) {
    PLAN(flight, STEP(0, 0), STEP(1, 0), STEP(2, 3), STEP(3, 16), STEP(4, 0), STEP(5, 26));
    flight->point[0] = flight->x;
    flight->point[1] = flight->y;
    flight->colours[0] = (T_colour_change){8, 16, 0};
  } else {
    PLAN(flight, STEP(0, 0), STEP(7, 1), STEP(3, 16), STEP(4, 0), STEP(5, 26));
    flight->point[0] = (int16_t)screen_width / 2;
    flight->point[1] = (int16_t)screen_height / 2;
    flight->colours[0] = (T_colour_change){10, 8, 0};
  }
  flight->colour_changes = 2;
  flight->colours[1] = (T_colour_change){16, 16, tribe_palette[player_tribe][3] - 2};
}
