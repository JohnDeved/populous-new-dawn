#include "../original.h"

// 0049d130
void toggle_world_view(void)

{
  if (((byte)level_flags & 8) != 0) {
    return;
  }
  if (draw_mode == 2) {
    stop_globe_drag();
    begin_globe_return(100000,0xe);
    return;
  }
  if (pointer_tool == 9) {
    merge_camera_input(0x6c,(uint)((held_input_flags & 0x100) != 0),ground_cell);
    step_box_drag(player_tribe * 0xc65 + 0x89d1c8,&rddata_chunk_data_0089798d);
  }
  else {
    if (pointer_tool != 7) goto LAB_0041891b;
    clear_placement_preview();
    clear_guard_post_preview();
  }
  clear_pointer_tool();
LAB_0041891b:
  if (world_view_step != 0) {
    return;
  }
  world_view_step = 0xb;
  return;
}
