#include "../original.h"

// 0042bfa0
/* Reset level state and set both random generators to 0x9d78afe */

void clear_level_state(void)

{
  int left;
  uint *color;
  undefined4 *unknown_word;
  byte *message_byte;
  byte (*reservation) [3];
  T_terrain_light *light;
  T_order *order;
  int *route_word;

  game_state.random = 0x9d78afe;
  game_state.tree_bank_toggle = 0;
  cosmetic_random = 0x9d78afe;
  color = video_palette;
  for (left = 0x100; left != 0; left = left + -1) {
    *color = 0;
    color = color + 1;
  }
  set_text_palette_entries(video_palette,1);
  game_state.order_turn = 0;
  game_state.turn = 0;
  game_state.class_counters[0] = 0;
  game_state.class_counters[1] = 0;
  game_state.class_counters[2] = 0;
  game_state.class_counters[3] = 0;
  game_state.class_counters[4] = 0;
  game_state.class_counters[5] = 0;
  game_state.class_counters[6] = 0;
  game_state.class_counters[7] = 0;
  game_state.class_counters[8] = 0;
  game_state.class_counters[9] = 0;
  game_state.class_counters[10] = 0;
  game_state.class_counters[0xb] = 0;
  unknown_word = &DAT_00974110;
  for (left = 0x14; left != 0; left = left + -1) {
    *unknown_word = 0;
    unknown_word = unknown_word + 1;
  }
  message_box_text = 0;
  extra_turns = 0;
  level_flags = level_flags | 0x10040;
  level_flags_2 = level_flags_2 & 0xffff9fff | 0x800010;
  message_byte = &message_box_state;
  for (left = 0x1c; left != 0; left = left + -1) {
    message_byte[0] = 0;
    message_byte[1] = 0;
    message_byte[2] = 0;
    message_byte[3] = 0;
    message_byte = message_byte + 4;
  }
  message_byte[0] = 0;
  message_byte[1] = 0;
  _DAT_0089bbf3 = 0;
  (*(uint32_t *)&opening_camera_kind) = 0;
  _DAT_0089bbfb = 0;
  world_view_step = 0;
  DAT_0089ce35 = 0;
  (*(uint32_t *)&DAT_0089bbff) = 0;
  (*(uint32_t *)&cam_1_x) = 0;
  (*(uint32_t *)&cam_1_angle_related) = 0;
  reset_globe();
  session_flags = session_flags & 0xffbfdfff;
  clear_hovered_things();
  game_state.units_allocated = 0;
  PART(game_state,858438,1) = 0;
  game_state.start_ground_changed[0] = 0;
  game_state.start_ground_changed[1] = 0;
  game_state.start_ground_changed[2] = 0;
  game_state.start_ground_changed[3] = 0;
  game_state.order_count = 0;
  guard_post_preview = (T_object *)0x0;
  game_state.light_count = 0;
  vconfig_index_start = 0;
  draw_mode = 0;
  current_obj_num = 0xff;
  game_state.order_cursor = 1;
  reservation = (byte (*) [3])&game_state.landing_reservation_count;
  for (left = 0xd; left != 0; left = left + -1) {
    *(byte *)((int)reservation + 0) = 0;
    *(byte *)((int)reservation + 1) = 0;
    *(byte *)((int)reservation + 2) = 0;
    *(byte *)((int)(reservation + 1) + 0) = 0;
    reservation = (byte (*) [3])(reservation[1] + 1);
  }
  light = game_state.lights;
  for (left = 0x2fa; left != 0; left = left + -1) {
    light->enabled = 0;
    light->f1 = 0;
    light->strength = 0;
    light->flicker = 0;
    light = (T_terrain_light *)&light->x;
  }
  light->enabled = 0;
  light->f1 = 0;
  order = game_state.orders;
  for (left = 2000; left != 0; left = left + -1) {
    order->command = 0;
    order->flags = 0;
    order->references = 0;
    order = (T_order *)&order->object;
  }
  route_word = &game_state.probed_route_length;
  for (left = 0x2bd0; left != 0; left = left + -1) {
    *route_word = 0;
    route_word = route_word + 1;
  }
  *(undefined2 *)route_word = 0;
  return;
}
