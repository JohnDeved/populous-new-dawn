#include "../original.h"

// 0042cf00
/* Close the menu over the star map. A name that is being typed ends outside */
void close_star_map_menu(void) { star_map_flags &= ~0x100; }
