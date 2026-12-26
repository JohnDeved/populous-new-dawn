#include "../original.h"

// 004f6af0
/* Count vehicles */

int count_vehicles(int param_1,undefined4 param_2)

{
  switch(param_2) {
  case 1:
  case 2:
    return (int)*(short *)(param_1 + 0xba9) + (int)*(short *)(param_1 + 0xba7);
  case 3:
  case 4:
    return (int)*(short *)(param_1 + 0xbad) + (int)*(short *)(param_1 + 0xbab);
  default:
    return 999;
  }
}
