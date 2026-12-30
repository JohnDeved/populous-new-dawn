#include "tooltips.h"

// 0044d0c0
/* Tooltip of an object; first showing inspects it (info panel, or command 0x4e for an enemy) */
void object_tooltip(T_object *object)
{
  uint8_t with_tribe;
  pointed_object = 0;
  if (!tooltips_on || !object) return;
  pointed_object = object->id;
  if (owns_tooltip(OBJECT_OWNER, object->id)) {
    if (tooltip_wait < delay_frames()) {
      tooltip_wait++;
    } else if (tooltip_text[0]) {
      tooltip_shown = 1;
      if (tooltip_wait == tooltip_delay) {
        tooltip_wait++;
        inspect_from_tooltip();
      }
    }
    return;
  }
  new_tooltip(OBJECT_OWNER, object->id);
  int text = tooltip_name(object, &with_tribe);
  if (!text) return;
  tooltip_wait = 0;
  place_tooltip();
  if (with_tribe == 1 && object->tribe != -1) write_tooltip_with_tribe(text, object->tribe);
  else write_tooltip(text);
}
