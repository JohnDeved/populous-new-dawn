#include "../original.h"

// 0047a8b0
/* Cursor picture for the present pointer tool */

char cursor_picture(void)

{
  if (middle_drag != 0) {
    return 1;
  }
  if ((((byte)game_state.game_flags & 0x20) != 0) && ((held_input_flags & 0x800) != 0)) {
    return 0x1b;
  }
  switch(pointer_tool) {
  case 10:
  case 0xc:
    return order_pointer;
  default:
    return 0xe;
  case 0xd:
    return ((byte)frame_counter & 3) + 0x1e;
  case 0x11:
    return 0xd;
  }
}
