#include "../original.h"

// 00451370
/* Whether a window (2 encyclopaedia) is open */
ushort window_is_open(int window) { return windows[window].flags & 0x100; }
