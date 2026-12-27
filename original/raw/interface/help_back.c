#include "help.h"

// 004251e0
/* Previous topic in the history, or -1 */
int __attribute__((fastcall)) help_back(T_help_history *history)
{
  return history->now ? history->topics[--history->now] : -1;
}
