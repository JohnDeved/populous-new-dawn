#include "../original.h"

// 004e7a10
/* Test whether two squares, each a centre and half size, overlap, with world wrap */

byte positions_overlap(short *first,int first_size,short *second,int second_size)

{
  uint uVar1;

  uVar1 = (int)*first - (int)*second >> 0x1f;
  uVar1 = ((int)*first - (int)*second ^ uVar1) - uVar1;
  if (0x7fff < (int)uVar1) {
    uVar1 = 0xffff - uVar1;
  }
  if ((int)uVar1 < second_size + first_size) {
    uVar1 = (int)first[1] - (int)second[1] >> 0x1f;
    uVar1 = ((int)first[1] - (int)second[1] ^ uVar1) - uVar1;
    if (0x7fff < (int)uVar1) {
      uVar1 = 0xffff - uVar1;
    }
    if ((int)uVar1 < second_size + first_size) {
      return CONCAT31((int3)(uVar1 >> 8),1);
    }
  }
  return uVar1 & 0xffffff00;
}
