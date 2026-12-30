#include "../original.h"

// 00451350
/* Mark a window as closed */
void close_window(int window) { windows[window].flags &= ~0x100; }
