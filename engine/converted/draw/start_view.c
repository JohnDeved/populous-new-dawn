#include "../original.h"

// 0042c730
void start_view(char param_1,undefined1 param_2)

{
  vconfig_index_start = param_2;
  apply_view_preset();
  level_flags = level_flags & 0xfffffff7;
  apply_land_detail();
  set_draw_mode(0,player_tribe * 'e' - 0x38);
  if (param_1 == '\0') {
    start_opening_camera(1);
  }
  return;
}
