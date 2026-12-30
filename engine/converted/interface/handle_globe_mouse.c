#include "keys.h"

// 0041ce30
/* On the globe: start or end a left button drag, recentre on a right click */
void handle_globe_mouse(void)
{
  if (draw_mode != 2) return;
  if (left_click && key_is_down(LEFT_BUTTON))
    begin_globe_drag(&globe_tex_struct, screen_coord_3_x, screen_coord_3_y);
  if (left_let_go) release_globe_drag(&globe_tex_struct);
  if (!(session_flags & 2) && !DAT_0089bbfb && right_let_go && render_state_flags & 4)
    start_globe_recentre(pointer_cell_x, pointer_cell_y);
}
