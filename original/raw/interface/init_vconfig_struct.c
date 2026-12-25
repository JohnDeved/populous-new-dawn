#include "../original.h"

// 00416f50
/* A view preset as it is without data/vconfig0.dat: preset 0 at 640 x 480 */

void init_vconfig_struct(T_vconfig_struct *preset)

{
  uint8_t *byte_of_preset;

  for (byte_of_preset = (uint8_t *)preset; byte_of_preset < (uint8_t *)(preset + 1);
      byte_of_preset = byte_of_preset + 1) {
    *byte_of_preset = 0;
  }
  preset->curvature = 46000;
  preset->draw_diameter = 50;
  preset->scale = 0x9f52;
  preset->sprite_reference_scale = 0x9f52;
  preset->depth_offset = 0x1964;
  preset->perspective_shift = 11;
  preset->pitch = 0x78c;
  preset->centre_offset_y = 16;
  preset->horizon_row = 222;
  preset->screen_width = 640;
  preset->screen_height = 480;
  preset->sprite_enlargement = 280;
  preset->corners[0] = -10;
  preset->corners[1] = -16;
  preset->corners[2] = 10;
  preset->corners[3] = -16;
  preset->corners[4] = 16;
  preset->corners[5] = 39;
  preset->corners[6] = -16;
  preset->corners[7] = 39;
  preset->bounds_kind = 1;
  ((uint8_t *)preset)[0x56] = 1;
  return;
}
