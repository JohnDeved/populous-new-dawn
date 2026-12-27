#include "../original.h"

// 00499a10
/* Whether the Flip Rotation option reverses turning */
int flip_rotation_on(void) { return level_flags & 0x80000; }
