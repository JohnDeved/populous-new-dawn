#include "panels.h"

// 004a2600
/* The followers tab cannot be opened */
void disable_followers_tab(void) { fixed_panel_buttons[5].flags |= 8; }
