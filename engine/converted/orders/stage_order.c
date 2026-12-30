#include "../original.h"

// 00435730
/* Write an order into the tribe's next staged slot and count it */

void stage_order(T_tribe *tribe,uint command,uint target,ushort cell)

{
  write_staged_order(tribe,tribe->staged_count,(byte)command,(short)target,cell,0);
  if (tribe->staged_total < 8) {
    tribe->staged_count = tribe->staged_count + 1;
    tribe->staged_total = tribe->staged_total + 1;
  }
  return;
}
