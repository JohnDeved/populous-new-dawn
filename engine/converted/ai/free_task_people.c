#include "../original.h"

// 004f2520
/* Free the people of a task */

void free_task_people(T_tribe *tribe,uint param_2)

{
  T_person *ppVar1;

  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if (ppVar1->task == param_2) {
      ppVar1->task = 0;
      ppVar1->task_flags = ppVar1->task_flags & 0xfe;
      ppVar1->flags3 = ppVar1->flags3 & 0xffffdfff;
    }
  }
  return;
}
