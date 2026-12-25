#include "../original.h"

// 004194f0
/* Clear the won and lost flags */

void clear_outcome(void)

{
  session_flags = session_flags & 0xf9ffffff;
  return;
}
