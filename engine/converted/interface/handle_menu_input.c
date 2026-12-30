#include "menus.h"

enum { BEFORE_REPEAT = 100, REPEATS = 50 };  // milliseconds

// Backspace takes letters away, more and more while it is held
SMALL void step_backspace(void)
{
  int takes = 0;
  if (!backspace_held) {
    takes = (backspace_pressed || backspace_was_held) && !backspace_repeats;
    backspace_was_held = backspace_repeats = 0;
    backspace_time = GetTickCount();
  } else {
    backspace_was_held = 1;
    uint32_t now = GetTickCount();
    if (backspace_time + (backspace_repeats ? REPEATS : BEFORE_REPEAT) < now) {
      takes = backspace_repeats = 1;
      backspace_time = now;
    }
  }
  if (!takes) return;
  int letters = 0;
  while (typed_text[letters]) letters++;
  if (letters) typed_text[letters - 1] = 0;
}

// 00458bd0
/* Keys and mouse of a frame while a menu is open. The pointer takes over when it moves */
void handle_menu_input(void)
{
  int32_t *pointer = pointer_position();
  menu_flags &= ~DOUBLE;
  backspace_pressed = 0;
  deliver_input_events(menu_input_handlers, 0, 0);
  if (typed_text) step_backspace();
  int moves = menu_pointer_x != pointer[0] || menu_pointer_y != pointer[1];
  menu_pointer_x = pointer[0];
  menu_pointer_y = pointer[1];
  if (moves) menu_idle_since = GetTickCount();
  menu_flags = moves ? menu_flags | MOVES | MOUSE_MODE : menu_flags & ~MOVES;
}
