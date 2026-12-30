#include "../original.h"

// 0048eb50
/* Set or clear flag 0x400 of the newest message: closing it returns the camera */

void set_message_camera_return(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x400;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xfffffbff;
  }
  return;
}
