#include "../original.h"

// 00451330
/* Mark a window as open: 2 encyclopaedia, 4 network games */
void open_window(int window) { windows[window].flags |= 0x100; }
