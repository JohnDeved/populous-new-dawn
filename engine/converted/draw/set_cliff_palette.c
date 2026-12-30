#include "../original.h"

// 004bdb50
/* The last 16 rows of the tints: colours of cliffs go over to colour 0, all others stay. The original
   keeps the cliffs in memory for its land, and calls this again when it has loaded those of the level */

void set_cliff_palette(void)

{
  uint8_t cliffs[0x2000];
  char in_cliffs[256] = {0};
  uint8_t *palette = (uint8_t *)pal0_mem;
  int i, step, channel;

  file_name_validation(global_string_buffer, &cliff0_filename_template);
  read_file_to_mem(global_string_buffer, cliffs, sizeof cliffs, 0);
  for (i = 0; i < 10 * 128; i++) {
    in_cliffs[cliffs[0x1b00 + i]] = 1;
  }
  for (i = 0; i < 16 * 128; i++) {
    in_cliffs[cliffs[0x800 + i]] = 0;
  }
  set_text_palette_entries(pal0_mem, 0);
  for (step = 0; step < 16; step++) {
    for (i = 0; i < 256; i++) {
      uint8_t colour = i;
      if (in_cliffs[i]) {
        uint8_t mixed[3];
        for (channel = 0; channel < 3; channel++) {
          int from = palette[4 * i + channel];
          mixed[channel] = from + (palette[channel] - from) * step / 15;
        }
        colour = find_palette_min_element(pal0_mem, mixed[0], mixed[1], mixed[2]);
      }
      al0_mem[0xf000 + 256 * step + i] = colour;
    }
  }
  set_text_palette_entries(pal0_mem, 1);
}
