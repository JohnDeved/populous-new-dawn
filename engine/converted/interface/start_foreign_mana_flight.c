#include "flights.h"

// 00482070
/* Mana flies between two other tribes on the control panel */
void start_foreign_mana_flight(int8_t from, int8_t to)
{
  T_mana_flight *flight = &reward_sparkles;
  int32_t place[4];
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  flight->from = from;
  flight->to = to;
  show_panel();
  middle_of(&flight->x, building_button_place(place, 34 + (player_tribe < from ? from - 1 : from)));
  middle_of(flight->target, building_button_place(place, 34 + (player_tribe < to ? to - 1 : to)));
  flight->point[0] = (int16_t)screen_width / 32 + flight->x;
  flight->point[1] = (flight->y + flight->target[1]) / 2;
  flight->count = 64;
  flight->colour = tribe_palette[from][3] - 2;
  flight->colour_changes = 2;
  flight->colours[0] = (T_colour_change){3, 3, 0};
  flight->colours[1] = (T_colour_change){6, 4, tribe_palette[to][3] - 2};
  PLAN(flight, STEP(0, 0), STEP(6, 1), STEP(10, 16));
}
