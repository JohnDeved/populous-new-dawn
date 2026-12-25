#include "../original.h"

// 00483930
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Space during a reward flight */

void skip_reward_flight(void)

{
  if (DAT_00988a96 < 2) {
    _DAT_00988a97 = 0;
    DAT_00988a9b = 1;
    _DAT_00988a9f = 0;
    DAT_00988a9d = 0;
    DAT_00988aa1 = 5;
    _DAT_00988a99 = 2;
    _DAT_00988abf = 0;
    _DAT_00988aa3 = 0xc;
    _DAT_00988ac3 = 0;
    _DAT_00988ac9 = *(undefined2 *)((uint8_t *)&DAT_00988ac3 + DAT_00988abd * 6);
    _DAT_00988ac7 = 8;
    _DAT_00988ac5 = 0;
    DAT_00988abd = 1;
  }
  if (DAT_0098c5b6 != '\0') {
    _DAT_0098c5b7 = 0;
    _DAT_0098c5bf = 0;
    DAT_0098c5bb = 1;
    _DAT_0098c5c3 = 1;
    DAT_0098c5bd = 0;
    DAT_0098c5c1 = 5;
    _DAT_0098c5b9 = 2;
  }
  return;
}
