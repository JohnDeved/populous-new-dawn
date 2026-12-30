#include "../original.h"

// 00418810
/* End a drag or building placement */

void cancel_pointer_tool(void)

{
  if (pointer_tool == 9) {
    merge_camera_input(0x6c,(uint)((held_input_flags & 0x100) != 0),ground_cell);
    step_box_drag(player_tribe * 0xc65 + 0x89d1c8,&rddata_chunk_data_0089798d);
    clear_pointer_tool();
    return;
  }
  if (pointer_tool == 7) {
    clear_placement_preview();
    clear_guard_post_preview();
    clear_pointer_tool();
    return;
  }
  return;
}
