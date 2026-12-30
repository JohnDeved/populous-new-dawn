// The star map, picture by picture.
#include "files/files.h"
#include "frontend/frontend.h"

constexpr u32 longest_step = 1000;  // milliseconds

static void read_input() {
  deliver_input_events(star_map_handlers, 0, 0);
  const i32 *const pointer = pointer_position();
  star_map_pointer[0] = pointer[0];
  star_map_pointer[1] = pointer[1];
}

static void measure_time() {
  const u32 now = timeGetTime(), passed = now - star_map_time;
  star_map_seconds = (passed > longest_step ? longest_step : passed) * .001;
  star_map_time = now;
}

// 004110e0
HOOKABLE void step_star_map() {
  if (has(StarMapFlag::starts_level)) {
    start_campaign_level(star_map_bodies[star_map_body].level);
    set_interface_state_2_3(i8(Screen::mission));
    clear(StarMapFlag::starts_level);
  }
  // The original also gives the palette to Windows and looks for its black. The page draws, so it needs neither
  if (has(StarMapFlag::new_palette)) {
    find_basic_colors(pal0_mem, &global_palette_indexes);
    clear(StarMapFlag::new_palette);
  }
  for (i32 i = 0; i < star_map_button_count; i++) star_map_buttons[i].pressed = 0;
  start_button_pressed = 0;
  if (has(StarMapFlag::menu_open)) step_star_map_menu();
  else read_input();
  measure_time();
  // A key or the menu may have changed that
  if (!has(StarMapFlag::menu_open)) {
    // Ours: the original finds the button under the pointer only after the click, so a quick click misses
    draw_star_map_panel();
    click_star_map_panel();
    draw_star_map_panel();
  }
  aim_star_map_camera();
  move_star_map_camera();
}
