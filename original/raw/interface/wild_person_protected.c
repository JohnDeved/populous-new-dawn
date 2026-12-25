#include "../original.h"

// 00499ab0
/* Test the script mark */

byte wild_person_protected(int param_1)

{
  return *(byte *)(param_1 + 0x7f) & 2;
}
