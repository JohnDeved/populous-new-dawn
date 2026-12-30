#include "flights.h"

// 00481da0
/* Mana flies between the player and the tribe that killed or lost a Shaman */
void start_death_mana_flight(int8_t from, int8_t to)
{
  T_mana_flight *flight = &reward_sparkles;
  int32_t place[4];
  int16_t other[2], own[2];
  if (from == -1 || to == -1 || (player_tribe != from && player_tribe != to)) return;
  int voice = play_sound(0, player_tribe == from ? 0xd1 : 0xd0, 0);
  if (voice) slide_voice(voice, 0);
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  flight->from = from;
  flight->to = to;
  show_panel();
  int tribe = player_tribe == to ? from : to;
  middle_of(other, building_button_place(place, 34 + (player_tribe < tribe ? tribe - 1 : tribe)));
  middle_of(own, building_button_place(place, 41));
  int leaves = player_tribe == from;
  flight->x = leaves ? own[0] : other[0];
  flight->y = leaves ? own[1] : other[1];
  flight->target[0] = leaves ? other[0] : own[0];
  flight->target[1] = leaves ? other[1] : own[1];
  flight->colour = tribe_palette[from][3] - 2;
  flight->sway_direction = 1;
  flight->point[0] = (int16_t)screen_width / 2;
  flight->point[1] = (int16_t)screen_height / 2;
  flight->colour_changes = 2;
  flight->colours[0] = (T_colour_change){8, 12, 0};
  flight->colours[1] = (T_colour_change){16, 10, tribe_palette[to][3] - 2};
  PLAN(flight, STEP(0, 0), STEP(6, 1), STEP(3, 8), STEP(4, 0), STEP(5, 22));
}
