#include "../original.h"

// 00431e60
/* Left edge and width of the message tabs, in 1 / 65536 of the screen. The width is an even number */

void set_message_tab_size(void)

{
  DAT_00683b78 = 0x2800;
  DAT_00683b7c = 0xccc;
  DAT_00683b80 = 0x10000;
  if ((parameterize_by_screen_width(0xccc) & 1) != 0) {
    DAT_00683b7c = DAT_00683b7c + 0x66;
  }
  return;
}
