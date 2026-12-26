#include "tooltips.h"

// 004af340
/* Tooltip of tab, tool, status, thing or cell under the pointer */
void step_world_tooltip(void)
{
  int cell = target_cell_x & 0xfe | (target_cell_y & 0xfe) << 8;
  int on_target = pointer_target_flags & 1;
  int placing = game_state.tribes[player_tribe].flags & 0x7fc00000;
  if (pointed_message_tab) message_tab_tooltip(pointed_message_tab);
  else if (on_target && placing && (fixed_tooltip_flags & 1 || (tooltip_owner == PLACEMENT_OWNER && pointed_cell == cell)))
    cell_tooltip(cell, PLACEMENT_OWNER);
  else if (pointed_status) status_tooltip(pointed_status);
  else if (hovered_person) object_tooltip(object_by_id[hovered_person]);
  else if (hovered_model) object_tooltip(object_by_id[hovered_model]);
  else if (on_target) cell_tooltip(cell, CELL_OWNER);
}
