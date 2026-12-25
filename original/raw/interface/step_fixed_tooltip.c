#include "tooltips.h"

// 0044db60
/* Count down the fixed tooltip and drop it when its time or object is gone. True while there is one */
char step_fixed_tooltip(void)
{
  if (!fixed_tooltip_time) return 0;
  int stays = --fixed_tooltip_time >= 1;
  if (stays && !(fixed_tooltip_flags & 8)) {
    const T_object *object = fixed_tooltip_place ? object_by_id[fixed_tooltip_place] : 0;
    stays = object && !(object->flags2 & 1) && object->class && fixed_tooltip_flags & 4;
  }
  if (stays) {
    tooltip_shown = 1;
    tooltip_scroll = 0;
    tooltip_scroll_wait = frames_last_second * 2;
  } else {
    reset_tooltip();
  }
  return 1;
}
