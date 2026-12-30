#include "../original.h"

// 00425140
/* Remember a topic */
void __attribute__((thiscall)) push_help_history(T_help_history *history, int topic)
{
  if (history->now == history->room) {
    for (int i = 0; i < history->room - 1; i++) history->topics[i] = history->topics[i + 1];
    history->now--;
  }
  history->topics[history->now++] = topic;
  history->count = history->now;
}
