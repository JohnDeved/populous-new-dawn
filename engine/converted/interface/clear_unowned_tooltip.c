#include "tooltips.h"

// 0044b090
/* Forget the tooltip when nothing is under the pointer */
void clear_unowned_tooltip(void)
{
  if (!hud_button_under_pointer && !pointed_object && !pointed_cell && !pointed_status && !pointed_message_tab)
    reset_tooltip();
}
