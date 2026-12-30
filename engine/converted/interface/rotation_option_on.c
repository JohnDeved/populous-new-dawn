#include "../original.h"

// 004999a0
/* Whether the Rotation option swaps the turning and sideways keys */
int rotation_option_on(void) { return level_flags & 0x200000; }
