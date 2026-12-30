#include "../original.h"

// 0047ac60
void toggle_pointer_follow(void)

{
  if ((session_flags & 0x400000) == 0) {
    if (hovered_person != 0) {
      session_flags = session_flags | 0x400000;
      DAT_0089c6db = (undefined2)screen_coord_3_y;
      DAT_0089c6d9 = (undefined2)screen_coord_3_x;
      keep_pointer_on_person();
      return;
    }
  }
  else {
    session_flags = session_flags & 0xffbfffff;
  }
  return;
}
