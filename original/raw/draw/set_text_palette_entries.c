#include "../original.h"

// 004a32d0
/* Set palette entries 254 and 255 to grey and white, or both to black */

void set_text_palette_entries(int param_1,char param_2)

{
  *(undefined1 *)(param_1 + 0x3fc) = 0;
  *(undefined1 *)(param_1 + 0x3fd) = 0;
  *(undefined1 *)(param_1 + 0x3fe) = 0;
  *(undefined1 *)(param_1 + 0x3f8) = 0;
  *(undefined1 *)(param_1 + 0x3f9) = 0;
  *(undefined1 *)(param_1 + 0x3fa) = 0;
  if (param_2 != '\0') {
    *(undefined1 *)(param_1 + 0x3fc) = 0xff;
    *(undefined1 *)(param_1 + 0x3fd) = 0xff;
    *(undefined1 *)(param_1 + 0x3fe) = 0xff;
    *(undefined1 *)(param_1 + 0x3f8) = 0x83;
    *(undefined1 *)(param_1 + 0x3f9) = 0x83;
    *(undefined1 *)(param_1 + 0x3fa) = 0x83;
  }
  return;
}
