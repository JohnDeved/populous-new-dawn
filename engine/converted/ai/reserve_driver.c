#include "../original.h"

// 004f3b10
/* Mark a person as the driver who stays with the vehicle */

void reserve_driver(T_person *person)

{
  person->task_flags = person->task_flags | 1;
  return;
}
