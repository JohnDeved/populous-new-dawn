#include "../original.h"

// 004f5d10
/* Set the phase of a computer task */

void set_task_phase(T_tribe *tribe,T_computer_task *task,ushort phase)

{
  task->phase = phase;
  return;
}
