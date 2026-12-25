#include "../original.h"

// 004f2430
/* Task slot + 1 of a person, 0 none, 99 taken by a marker command */

undefined1 person_task(int param_1)

{
  return *(undefined1 *)(param_1 + 0xaf);
}
