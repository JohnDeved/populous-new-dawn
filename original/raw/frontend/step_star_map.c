#include "star_map.h"

// 004110e0
/* Input, bodies and camera of the star map, and the start of a level */
void step_star_map(void)
{
  if (star_map_flags & START) {
    start_campaign_level(star_map_bodies[star_map_body].level);
    set_interface_state_2_3(2);
    star_map_flags &= ~START;
  }
  if (star_map_flags & PALETTE) {
    find_basic_colors(pal0_mem, &global_palette_indexes);
    star_map_flags &= ~PALETTE;
  }
  // Buttons stay pressed for one picture
  for (int i = 0; i < star_map_button_count; i++) star_map_buttons[i].pressed = 0;
  start_button_pressed = 0;
  if (star_map_flags & MENU_OPEN) {
    step_star_map_menu();
  } else {
    deliver_input_events(star_map_handlers, 0, 0);
    int32_t *pointer = pointer_position();
    star_map_pointer[0] = pointer[0];
    star_map_pointer[1] = pointer[1];
  }
  uint32_t now = GetTickCount(), passed = now - star_map_time;
  star_map_seconds = (passed > 1000 ? 1000 : passed) * .001;
  star_map_time = now;
  if (!(star_map_flags & MENU_OPEN)) {
    // The original finds the button under the pointer only after the click, so a quick click misses
    draw_star_map_panel();
    click_star_map_panel();
    draw_star_map_panel();
  }
  aim_star_map_camera();
  move_star_map_camera();
}
