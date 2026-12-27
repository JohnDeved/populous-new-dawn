#include "panels.h"

// 0049da00
/* Right click on a building button: go to the next own building of that model */
void visit_building(T_button *button) { focus_next_building(button->key); }
