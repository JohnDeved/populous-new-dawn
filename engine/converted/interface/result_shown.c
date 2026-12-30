#include "pointed.h"

// 004ff4f0
/* Condition: the level is won or lost */
int result_shown(void)
{
  return (session_flags & 0x6000000) != 0;
}
