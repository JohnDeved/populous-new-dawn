#include "tooltips.h"

// 0044cf90
/* Tooltip of a message tab */
void message_tab_tooltip(int tab)
{
  pointed_message_tab = 0;
  if (!tooltips_on) return;
  pointed_message_tab = tab;
  if (owns_tooltip(MESSAGE_OWNER, tab - 1)) {
    wait_for_tooltip();
    return;
  }
  new_tooltip(MESSAGE_OWNER, tab - 1);
  int text = message_tooltip(tab - 1);
  if (!text) return;
  tooltip_wait = 0;
  place_tooltip();
  write_tooltip(text);
}
