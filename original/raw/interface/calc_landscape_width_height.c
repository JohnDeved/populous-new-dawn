#include "panels.h"

// 0044b770
/* Place of the map on the screen: the last button that the fixed panel got */
void calc_landscape_width_height(int32_t *x, int32_t *y, int32_t *width, int32_t *height)
{
  int panel = open_panels[open_panel_place(fixed_panel)].panel;
  if (!panel) return;
  const T_button *map = &buttons[panels[panel].first_button];
  *x = pixels_across(map->click_place[0]);
  *y = pixels_down(map->click_place[1]);
  *width = pixels_across(map->size[0]);
  *height = pixels_down(map->size[1]);
}
