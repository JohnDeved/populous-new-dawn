#include "../original.h"

// 00436b90
/* Test whether a person's model, or a ghost, may take a command */

char accepts_person_order(int param_1,byte param_2)

{
  if ((*(byte *)(param_1 + 0x11) & 8) == 0) {
    return '\x01' - ((order_types[param_2].people & 1 << (*(byte *)(param_1 + 0x2b) & 0x1f)) == 0);
  }
  return (order_types[param_2].flags & 0x4000000) != 0;
}
