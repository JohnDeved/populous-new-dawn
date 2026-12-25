#include "../original.h"

// 0051fcd0
/* Test whether the reload time is over */

bool firewarrior_loaded(int param_1)

{
  return *(char *)(param_1 + 0xb2) == '\0';
}
