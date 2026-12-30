#include "../original.h"

// 00451150
/* Move the camera to the point of the map under the pointer, and the pointer to its middle */
void go_to_map_point(void)
{
  int left, top, width, height;
  calc_landscape_width_height(&left, &top, &width, &height);
  int across = (int)screen_coord_3_x - left - (width / 2 - 2), down = (int)screen_coord_3_y - top - (height / 2 - 2);
  int radius = (width < height ? width : height) / 2 - 2;
  if (across * across + down * down > radius * radius) return;

  const T_tribe *tribe = &game_state.tribes[player_tribe];
  int angle = (int16_t)tribe->camera_angle;
  int right = ((int)screen_coord_3_x - (width >> 1) - left) * 0.83;
  int ahead = (height - (height >> 1) - (int)screen_coord_3_y + top) * 0.83;
  int cosine = 128.0 / width * ((int32_t *)cosine_table)[angle], sine = 128.0 / height * ((int32_t *)sine_table)[angle];
  int x = ((right * cosine >> 16) + (ahead * sine >> 16)) * 2 + (tribe->camera_x >> 8);
  int y = ((-(right * sine) >> 16) + (ahead * cosine >> 16)) * 2 + (tribe->camera_y >> 8);
  merge_camera_input(0x4d, x & 0xfe | (y & 0xfe) << 8, angle);
  move_mouse_pointer(left + width / 2, top + height / 2 + 1);
  play_sound(0, 100, 1);
}
