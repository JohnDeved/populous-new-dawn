#include "star_map.h"

// 0047e530
/* Clicks on the buttons of the levels and the start button */
void click_star_map_panel(void)
{
  if (!(star_map_flags & LEFT_DOWN)) return;
  for (int i = 0; i < star_map_button_count; i++) {
    if (!is_level_open(i + 1) || !star_map_buttons[i].pointed) continue;
    if (!(star_map_flags & CLOSING_IN)) star_map_body = star_map_body_of(i + 1);
    star_map_buttons[i].pressed = 1;
  }
  if (start_button_pointed) launch_level();
  star_map_flags &= ~LEFT_DOWN;
}
