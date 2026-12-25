#include "../original.h"

// 004f5050
/* First spell of an attack, if it can be cast at its spell marker */

byte spell_before_leaving(byte *param_1)

{
  byte bVar1;

  bVar1 = *param_1;
  if ((bVar1 < 2) || (0x11 < bVar1)) {
    bVar1 = 0;
  }
  return bVar1;
}
