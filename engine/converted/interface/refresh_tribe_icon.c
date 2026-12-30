#include "panels.h"

// 0049d630
/* Hide the icon of a tribe that is out of the game */
void refresh_tribe_icon(T_button *button) { button->visible = !is_tribe_out(other_tribe(button->key)); }
