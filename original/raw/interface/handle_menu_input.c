#include "menus.h"

// 00458bd0
/* Keys and mouse of a frame while a menu is open. The pointer takes over when it moves */
void handle_menu_input(void)
{
  int32_t *pointer = pointer_position();
  menu_flags &= ~DOUBLE;
  deliver_input_events(menu_input_handlers, 0, 0);
  int moves = menu_pointer_x != pointer[0] || menu_pointer_y != pointer[1];
  menu_pointer_x = pointer[0];
  menu_pointer_y = pointer[1];
  menu_flags = moves ? menu_flags | MOVES | MOUSE_MODE : menu_flags & ~MOVES;
}
