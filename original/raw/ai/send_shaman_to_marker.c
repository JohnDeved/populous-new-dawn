#include "../original.h"

// 004f2890
/* Order a tribe's Shaman to walk to a script marker */

void send_shaman_to_marker(T_tribe *tribe,int param_2)

{
  byte bStack_5;
  short local_4;
  short local_2;

  if (tribe->shaman != (T_person *)0x0) {
    bStack_5 = (byte)(level_header.markers[param_2] >> 8) & 0xfe;
    local_4 = ((level_header.markers[param_2] & 0xfe) + 1) * 0x100;
    local_2 = (bStack_5 + 1) * 0x100;
    order_walk_to(tribe->shaman,(uint *)&local_4);
  }
  return;
}
