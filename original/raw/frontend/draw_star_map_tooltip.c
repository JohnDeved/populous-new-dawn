#include "star_map.h"

// 0047ea90
/* A tooltip waits half a second. It begins anew only with another text */
void draw_star_map_tooltip(int text)
{
  if (star_map_tooltip == text) return;
  star_map_tooltip = text;
  star_map_tooltip_time = GetTickCount();
}
