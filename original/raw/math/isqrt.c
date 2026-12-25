#include "../original.h"

// 00586000
/* Integer square root, rounded down, by Newton steps from a table value */

uint isqrt(uint number)

{
  int bit;
  uint root;

  if (number == 0) return 0;
  bit = 0x1f;
  while (number >> bit == 0) bit = bit + -1;
  for (root = (uint)*(ushort *)((uint8_t *)&DAT_00586034 + bit * 2); (int)(number / root) < (int)root;
      root = root + number / root >> 1) {
  }
  return root;
}
