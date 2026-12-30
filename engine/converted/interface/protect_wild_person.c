#include "../original.h"

// 00499aa0
/* Script mark (person+0x7f, 2): not killed by births and no walk home after conversion */

void protect_wild_person(int param_1)

{
  *(byte *)(param_1 + 0x7f) = *(byte *)(param_1 + 0x7f) | 2;
  return;
}
