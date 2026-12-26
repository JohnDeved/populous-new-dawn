#include "pointed.h"

// 004ff430
/* Condition: the encyclopaedia is closed */
int encyclopaedia_closed(void)
{
  return !window_is_open(2);
}
