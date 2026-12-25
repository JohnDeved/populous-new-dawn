#include "tooltips.h"

// 0044d470
/* Tooltip of the button under the pointer */
void button_tooltip(T_button *button)
{
  if (!owns_tooltip(BUTTON_OWNER, button->index) || !button->visible) {
    tooltip_wait = 0;
    tooltip_owner = BUTTON_OWNER;
    tooltip_subject = button->index;
    place_tooltip();
    return;
  }
  if (tooltip_wait <= delay_frames()) {
    tooltip_wait++;
    return;
  }
  if (!button->tooltip || !tooltips_on) return;
  tooltip_shown = 1;
  wchar_t *text = (&texts)[button->tooltip];
  if (button->tooltip_format == 1)
    printf_internal(tooltip_text, text, button->key);
  else if (button->tooltip_format == 2)
    write_tooltip_with_tribe(button->tooltip, other_tribe(button->key));
  else if (button->tooltip_format == 3)  // the Shaman takes a place too
    printf_internal(tooltip_text, text, people_shown > 0 ? people_shown - 1 : 0,
                    housing_room_shown > 0 ? housing_room_shown - 1 : 0);
  else
    write_tooltip(button->tooltip);
}
