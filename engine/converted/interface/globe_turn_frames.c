#include "../original.h"

// 00417470
int globe_turn_frames(void)

{
  transition_pictures = (byte)((int)(frames_last_second * 3 + ((int)(frames_last_second * 3) >> 0x1f & 3U))
                       >> 2) & 0xfe;
  if ((char)transition_pictures < '\b') {
    transition_pictures = 8;
  }
  if (' ' < (char)transition_pictures) {
    transition_pictures = 0x20;
  }
  return (int)(char)transition_pictures;
}
