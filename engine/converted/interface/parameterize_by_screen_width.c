#include "../original.h"

// 0044a1f0
/* Convert positive viewport width for the campaign message strip */

int parameterize_by_screen_width(int param_1)

{
  return (int)((short)screen_width * param_1 + ((short)screen_width * param_1 >> 0x1f & 0xffffU)) >>
         0x10;
}
