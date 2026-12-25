#include "flights.h"

// 004819c0
/* Set up the flight of a building reward */
void start_building_reward_flight(T_object *reward)
{
  T_building_flight *flight = &building_reward_flight;
  int32_t place[4];
  play_sliding(0xcc);
  play_sliding(0xcb);
  clear_record(flight, sizeof *flight);
  flight->active = 1;
  show_panel_to_player();
  const T_unit_type_building *type = &unit_type_array_building[PART(*reward, 0x74, 1)];
  flight->reward = reward->id;
  reward_flight_start_point(&flight->x, reward);
  show_buildings_tab();
  middle_of(flight->target, building_button_place(place, type->button));
  flight->centre[0] = middle_x();
  flight->centre[1] = middle_y();
  if (demo_flags & 8) change_display_setting(8, 0, 1);
  flight->pitch = 0x600;
  flight->model = type->first_model;
  flight->now_x = flight->x;
  flight->now_y = flight->y;
  flight->size = 8;
  flight->piece_count = objs0_mem[flight->model].facs_num;
  for (int i = 0; i < flight->piece_count; i++) {
    T_model_piece *piece = &flight->pieces[i];
    for (int axis = 0; axis < 3; axis++) piece->angles[axis] = cosmetic() & 0x7ff;
    piece->frames_left = cosmetic() % 34;
  }
  PLAN(flight, STEP(0, 0), STEP(2, 18), STEP(4, 22), STEP(5, 30), STEP(6, 100));
}
