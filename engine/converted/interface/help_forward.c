#include "help.h"

// 004251c0
/* Next topic in the history, or -1 */
int __attribute__((fastcall)) help_forward(T_help_history *history)
{
  return (uint32_t)history->now < (uint32_t)history->count ? history->topics[++history->now] : -1;
}
