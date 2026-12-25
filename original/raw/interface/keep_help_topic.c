#include "help.h"

// 00425180
/* Remember the topic left by Back. After the 64th topic this writes one place behind the end */
void __attribute__((thiscall)) keep_help_topic(T_help_history *history, int topic)
{
  if (history->room - history->now == 1)
    for (int i = 0; i < history->room - 1; i++) history->topics[i] = history->topics[i + 1];
  history->topics[history->now] = topic;
}
