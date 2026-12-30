#include "pointed.h"

// 004ff550
/* Condition: the window for network games is open */
int network_window_open(void)
{
  return window_is_open(4);
}
