#include "../original.h"

// 004174b0
/* Frames of a view change: three quarters of a second, even, 8 to 32, scaled in demos */

int view_transition_frames(void)

{
  transition_pictures = (byte)((int)(frames_last_second * 3 + ((int)(frames_last_second * 3) >> 0x1f & 3U))
                       >> 2) & 0xfe;
  if ((char)transition_pictures < '\b') {
    transition_pictures = 8;
  }
  if (' ' < (char)transition_pictures) {
    transition_pictures = 0x20;
  }
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    transition_pictures = (byte)(((int)(char)transition_pictures << 8) / DAT_0089c6a9);
  }
  return (int)(char)transition_pictures;
}
