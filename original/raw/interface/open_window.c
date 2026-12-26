#include "../original.h"

// 00451330
/* Mark a window as open: 2 encyclopaedia, 4 network games */
void open_window(int window) { PART(DAT_005a219c, window * 0x1e, 2) |= 0x100; }
