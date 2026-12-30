#include "../original.h"

// 0042adc0
/* Find the palette indices closest to 14 fixed colours such as white, black, red and yellow */

void find_basic_colors(uint *param_1,byte *param_2)

{
  byte bVar1;

  set_text_palette_entries(param_1,0);
  bVar1 = find_palette_min_element(param_1,0xff,0xff,0xff);
  *param_2 = bVar1;
  bVar1 = find_palette_min_element(param_1,0xc,0xc,0xc);
  param_2[1] = bVar1;
  bVar1 = find_palette_min_element(param_1,0xff,0,0);
  param_2[2] = bVar1;
  bVar1 = find_palette_min_element(param_1,0,0xff,0);
  param_2[3] = bVar1;
  bVar1 = find_palette_min_element(param_1,0,0,0xff);
  param_2[4] = bVar1;
  bVar1 = find_palette_min_element(param_1,0xff,0xff,0);
  param_2[5] = bVar1;
  bVar1 = find_palette_min_element(param_1,0xff,0,0xff);
  param_2[6] = bVar1;
  bVar1 = find_palette_min_element(param_1,0,0xff,0xff);
  param_2[7] = bVar1;
  bVar1 = find_palette_min_element(param_1,0,0,0xc2);
  param_2[8] = bVar1;
  bVar1 = find_palette_min_element(param_1,0xaa,0xaa,0xaa);
  param_2[9] = bVar1;
  bVar1 = find_palette_min_element(param_1,0x75,0x75,0x75);
  param_2[10] = bVar1;
  bVar1 = find_palette_min_element(param_1,0x55,0x28,0x48);
  param_2[0xb] = bVar1;
  bVar1 = find_palette_min_element(param_1,0x7d,4,4);
  param_2[0xc] = bVar1;
  bVar1 = find_palette_min_element(param_1,0x7d,4,4);
  param_2[0xd] = bVar1;
  set_text_palette_entries(param_1,1);
  return;
}
