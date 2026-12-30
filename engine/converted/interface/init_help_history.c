#include "help.h"

// 0045d870
/* Room for 64 topics, empty history. One more place than the original has: see keep_help_topic */
void init_help_history(void)
{
  help_history.room = 64;
  help_history.topics = operator_new(65 * 4);
  help_history.now = 0;
  help_history.count = 0;
}
