#include "../original.h"

// 00451350
/* Mark a window as closed */
void close_window(int window) { PART(DAT_005a219c, window * 0x1e, 2) &= ~0x100; }
