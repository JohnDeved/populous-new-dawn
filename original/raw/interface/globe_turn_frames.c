#include "../original.h"

// 00417470
int globe_turn_frames(void)

{
  DAT_0089d172 = (byte)((int)(frames_last_second * 3 + ((int)(frames_last_second * 3) >> 0x1f & 3U))
                       >> 2) & 0xfe;
  if ((char)DAT_0089d172 < '\b') {
    DAT_0089d172 = 8;
  }
  if (' ' < (char)DAT_0089d172) {
    DAT_0089d172 = 0x20;
  }
  return (int)(char)DAT_0089d172;
}
