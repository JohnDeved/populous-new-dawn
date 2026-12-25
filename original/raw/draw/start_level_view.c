#include "../original.h"

// 0042c6d0
void start_level_view(undefined4 param_1,char param_2)

{
  restore_shaded_colours();
  vconfig_index_start = 0;
  apply_view_preset();
  level_flags = level_flags & 0xfffffff7;
  apply_land_detail();
  set_draw_mode(0,player_tribe * 'e' - 0x38);
  if (param_2 == '\0') {
    start_opening_camera(1);
  }
  return;
}
