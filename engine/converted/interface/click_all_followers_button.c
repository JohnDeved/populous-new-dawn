#include "panels.h"

// 004a1090
/* Pick people of any class: one, five with Ctrl, all with Shift */
void click_all_followers_button(void)
{
  if (draw_mode != 2) select_people_of_kind(shift_is_down() ? 4 : ctrl_is_down() ? 5 : 0, 0, 0, 0);
}
