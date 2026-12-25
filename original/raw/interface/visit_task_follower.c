#include "panels.h"

// 004a1340
/* Right click in the followers tab: go to the next person of a class and task */
void visit_task_follower(T_button *button)
{
  focus_next_person(button->key / 5, button->key % 5 + 1, shift_is_down());
}
