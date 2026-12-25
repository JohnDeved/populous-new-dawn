#include "../original.h"

// 004a8e10
/* Test that a tree or log is not fully reserved by carriers */

bool wood_is_free(int param_1)

{
  return (*(byte *)(param_1 + 0x12) & 0x10) == 0;
}
