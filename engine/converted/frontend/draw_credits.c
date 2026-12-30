#include "credits.h"
#include "../windows/plain_input.h"

enum { SET_UP = 1, RUNS = 3, LEAVES = 4, ASKED_TO_LEAVE = 5 };  // interface_state_3
enum { MENUS = 7 };  // interface_state
enum { ESCAPE = 1, SPACE = 0x39, LEFT = 0xf0, RIGHT = 0xf1, MIDDLE = 0xf2 };
enum { SLOW = 16, FAST = 4 };  // milliseconds for one line of the screen

static int pressed(int button) { return keys_down[button] && !keys_up[button]; }

// 004a9380
/* One picture of the credits: they move up by the time, for one step faster after Space */
void draw_credits(void)
{
  read_plain_input();  // the original's main loop does it
  if (interface_state_3 == SET_UP) {
    load_landscape_palette();
    find_basic_colors(pal0_mem, &global_palette_indexes);
    set_interface_state_3(RUNS);
    load_credits();
    credits_time = GetTickCount();
    keys_down[ESCAPE] = keys_up[ESCAPE] = 0;
    clear_mouse_buttons();
  } else if (interface_state_3 == LEAVES || interface_state_3 == ASKED_TO_LEAVE) {
    set_interface_state_3_1();
    return;
  }
  int step = key_pressed == SPACE ? FAST : SLOW;
  int leaves = key_pressed == ESCAPE;
  key_pressed = 0;
  if (leaves || pressed(LEFT) || pressed(MIDDLE) || pressed(RIGHT)) {
    set_interface_state_2_3(MENUS);
    keys_down[ESCAPE] = keys_up[ESCAPE] = 0;
    clear_mouse_buttons();
  }
  uint32_t now = GetTickCount();
  for (; credits_time < now; credits_time += step) credits_y--;
  draw_credits_text();
}
