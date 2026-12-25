#include "../original.h"

// 00499960
/* Whether a Prison (building 19) stands */

bool prison_exists(void)

{
  return PTR_008922e8 != (T_object *)0x0;
}
