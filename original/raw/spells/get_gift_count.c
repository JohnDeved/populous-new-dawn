#include "../original.h"

// 004c2ae0
/* Shots of a spell that came as gifts */

byte get_gift_count(int param_1,int param_2)

{
  return *(byte *)(param_2 + 0x96071e + param_1 * 0x38) >> 4;
}
