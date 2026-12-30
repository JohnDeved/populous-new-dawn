#include "demo.h"

// 004c5a80
/* Start the rolling demo. The original also remembers to start it again from the menu if its list ends */
void start_demo(int item)
{
  if (current_frame_buffer) update_screen_2(point_0_end + current_frame_buffer * 8, 0, 0);
  load_level_flags &= ~0x4000000;
  clear_level_state();
  level_flags &= ~0x10;
  player_tribe = 0;
  set_interface_state_2_3(2);
  load_level_flags |= 0x80000;
  start_rolling_demo(1, FROM_MENU);
}
