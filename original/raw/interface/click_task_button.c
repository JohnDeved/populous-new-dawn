#include "panels.h"

// 004a1240
/* Pick people of a class and task: one, five with Ctrl, all with Shift. Five keys per class;
   the first five are for all classes together */
void click_task_button(T_button *button)
{
  if (draw_mode == 2 || button->key < 0) return;
  int task = button->key % 5 + 1, model = button->key / 5;
  int all = model ? 3 : 2;
  select_people_of_kind(shift_is_down() ? all : ctrl_is_down() ? 5 : 0, 0, model, task);
}
