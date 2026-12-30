#include "tooltips.h"

// 0044d2a0
/* Tooltip of a cell or of a building place */
void cell_tooltip(short cell, int owner)
{
  uint8_t with_tribe, tribe;
  pointed_cell = 0;
  if (!tooltips_on) return;
  pointed_cell = cell;
  if (owns_tooltip(owner, cell)) {
    wait_for_tooltip();
    return;
  }
  new_tooltip(owner, cell);
  int text = cell_name(cell, owner, &with_tribe, &tribe);
  if (text) {
    tooltip_wait = 0;
    place_tooltip();
    if (with_tribe == 1) write_tooltip_with_tribe(text, tribe);
    else write_tooltip(text);
    if (fixed_tooltip_flags & 1) {  // a warning: at once
      tooltip_wait = delay_frames() + 1;
      tooltip_warns = 1;
      tooltip_shown = 1;
    }
  }
  fixed_tooltip_flags &= 0xfe;
}
