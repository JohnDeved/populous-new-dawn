#include "pointed.h"

// 004ff3d0
/* Condition: the cheat that changes settings is on */
int settings_table_open(void)
{
  return held_input_flags & 1;
}
