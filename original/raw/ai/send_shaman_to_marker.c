#include "../original.h"

// 004f2890
/* Order a tribe's Shaman to walk to a script marker */

void send_shaman_to_marker(T_tribe *tribe,int param_2)

{
  byte bStack_5;
  short place_4[2];

  if (tribe->shaman != (T_person *)0x0) {
    bStack_5 = (byte)(level_header.markers[param_2] >> 8) & 0xfe;
    place_4[0] = ((level_header.markers[param_2] & 0xfe) + 1) * 0x100;
    place_4[1] = (bStack_5 + 1) * 0x100;
    order_walk_to(tribe->shaman,(uint *)place_4);
  }
  return;
}
