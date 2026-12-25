#include "../original.h"

// 004f3af0
/* Whether an attack task leaves a driver in each vehicle */

undefined1 attack_keeps_driver(T_tribe *tribe,T_computer_task *task)

{
  return task->field_0x27;
}
