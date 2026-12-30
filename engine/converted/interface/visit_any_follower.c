#include "panels.h"

// 004a1120
/* Right click on the follower total: go to the next person of any class */
void visit_any_follower(void) { focus_next_person(0, 0, shift_is_down()); }
