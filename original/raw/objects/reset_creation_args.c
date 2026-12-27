#include "../original.h"

// 0049b640
/* No building waits for its place on the land */

void reset_creation_args(void)

{
  has_creation_args = 0;
  creation_args_end = &DAT_008926c7;
  creation_args_start = creation_args;
  creation_args_top = creation_args;
  return;
}
