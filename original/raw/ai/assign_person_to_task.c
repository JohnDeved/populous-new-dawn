#include "../original.h"

// 004f2440
/* Set a person's task slot + 1 and clear his driver mark; with 0 he may use vehicles on his own
   again */

void assign_person_to_task(int param_1,int param_2)

{
  *(byte *)(param_1 + 0x7f) = *(byte *)(param_1 + 0x7f) & 0xfe;
  *(char *)(param_1 + 0xaf) = (char)param_2;
  if (param_2 == 0) {
    *(uint *)(param_1 + 0x14) = *(uint *)(param_1 + 0x14) & 0xffffdfff;
  }
  return;
}
