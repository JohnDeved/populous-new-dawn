#include "../original.h"

// 0042a0a0
/* Set the first level and the 640 x 480, 8 bit screen at program start */

void set_startup_defaults(void)

{
  screen_resolution_index_current = 0;
  screen_resolutions[0].bits = 8;
  level_flags_2 = level_flags_2 | 2;
  _DAT_0089c671 = _DAT_0089c671 & 0xffffffef;
  level_number = 1;
  screen_width = 640;
  screen_resolutions[0].width = 640;
  screen_height = 480;
  screen_resolutions[0].height = 480;
  if ((session_flags_2 & 0x10) != 0) {
    level_number = 28;
  }
  sky_clear_color = 0x78;
  bl320_sprite_default_width = 32;
  level_number_1b = (byte)level_number;
  draw_mode = 0;
  PART(game_state,633546,4) = 0;
  _DAT_008928f9 = 1;
  PART(game_state,842049,1) = 1;
  _DAT_008928fb = 1;
  return;
}
