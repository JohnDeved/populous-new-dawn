#include "panels.h"

// 004a2610
/* The buildings tab cannot be opened */
void disable_buildings_tab(void) { fixed_panel_buttons[4].flags |= 8; }
