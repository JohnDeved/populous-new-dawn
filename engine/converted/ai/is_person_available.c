#include "../original.h"

// 004f25b0
/* Test that a person is idle and in no computer task */

undefined4 is_person_available(int param_1)

{
  if (((person_state_types[*(byte *)(param_1 + 0x2c)].flags & 8) != 0) &&
     (*(char *)(param_1 + 0xaf) == '\0')) {
    return 1;
  }
  return 0;
}
