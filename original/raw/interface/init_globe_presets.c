#include "../original.h"

// 00416de0
/* Preset 4 of every resolution, the ground end of the way to the world view */

void init_globe_presets(void)

{
  T_vconfig_struct *preset;

  for (preset = vconfig_dat_mem + 4; preset < vconfig_dat_mem + 50; preset = preset + 5) {
    preset->draw_diameter = 50;
    preset->curvature = 0;
    preset->depth_offset = 0x1964;
    preset->perspective_shift = 11;
    preset->scale = 0x4552;
    preset->pitch = 0x600;
    preset->centre_offset_x = 0;
    preset->centre_offset_y = -16;
    preset->bounds_kind = 0;
  }
  return;
}
