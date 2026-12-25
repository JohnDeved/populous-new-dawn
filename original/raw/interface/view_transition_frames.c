#include "../original.h"

// 004174b0
/* Frames of a view change: three quarters of a second, even, 8 to 32, scaled in demos */

int view_transition_frames(void)

{
  DAT_0089d172 = (byte)((int)(frames_last_second * 3 + ((int)(frames_last_second * 3) >> 0x1f & 3U))
                       >> 2) & 0xfe;
  if ((char)DAT_0089d172 < '\b') {
    DAT_0089d172 = 8;
  }
  if (' ' < (char)DAT_0089d172) {
    DAT_0089d172 = 0x20;
  }
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    DAT_0089d172 = (byte)(((int)(char)DAT_0089d172 << 8) / DAT_0089c6a9);
  }
  return (int)(char)DAT_0089d172;
}
