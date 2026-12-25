#include "tooltips.h"

// 0044d6d0
/* Tooltip of the status owner */
void status_tooltip(short text)
{
  if (!tooltips_on || !text) return;
  if (owns_tooltip(STATUS_OWNER, text)) {
    wait_for_tooltip();
    return;
  }
  new_tooltip(STATUS_OWNER, text);
  tooltip_wait = 0;
  place_tooltip();
  write_tooltip(text);
}
