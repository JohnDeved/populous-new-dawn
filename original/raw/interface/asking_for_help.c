#include "pointed.h"

// 004ff0e0
/* Condition: the next click asks for help */
int asking_for_help(void)
{
  return pointer_tool == HELP_TOOL;
}
