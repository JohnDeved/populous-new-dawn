#include "../original.h"

// 00499a70
uint autocast_on(void)

{
  return level_flags & 0x20000;
}
