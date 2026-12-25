#include "../original.h"

// 004de740
/* Tribe a Spy copies: top 2 bits of person.disguise, also while the countdown runs */

byte copied_tribe(int param_1)

{
  return *(byte *)(param_1 + 0xb2) >> 6;
}
