#include "pointed.h"

// 004fee70
/* Condition: no question waits for yes or no */
int no_question_open(void)
{
  return !(session_flags & 0x80000000);
}
