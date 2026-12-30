#include "help.h"

// 0045dcb0
/* A new page starts at its top. The original then lays its text out, which happens outside */
void update_help_text(void)
{
  if (help_text_shown == (&texts)[help_topic] && !help_page_changed) return;
  help_text_shown = (&texts)[help_topic];
  help_page_changed = 0;
  help_scroll = 0;
}
