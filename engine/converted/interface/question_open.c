#include "pointed.h"

// 004ff450
/* Condition: a question waits for yes or no */
int question_open(void)
{
  return (session_flags & 0x80000000) != 0;
}
