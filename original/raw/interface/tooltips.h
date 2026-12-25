// The one tooltip. Whoever wants it names himself and his subject; after a while it is shown
#pragma once
#include "../original.h"

enum { NO_OWNER, BUTTON_OWNER, CELL_OWNER, OBJECT_OWNER = 4, STATUS_OWNER, MESSAGE_OWNER, PLACEMENT_OWNER };

#define SMALL static inline __attribute__((always_inline))

// About a second of the rate at the first tooltip of the program, kept from then on
SMALL int delay_frames(void)
{
  if (!tooltip_delay) tooltip_delay = (int)frames_last_second < 12 ? 12 : frames_last_second;
  return tooltip_delay;
}

SMALL int owns_tooltip(int owner, int subject)
{
  return tooltip_owner == owner && tooltip_subject == (int16_t)subject;
}

SMALL void place_tooltip(void)
{
  tooltip_x = (int16_t)screen_width * hud_pointer_part_x / 65536 + 8;
  tooltip_y = ((int16_t)screen_height * hud_pointer_part_y + (int16_t)screen_height / 2) / 65536 + 20;
}

SMALL void new_tooltip(int owner, int subject)
{
  tooltip_owner = owner;
  tooltip_subject = subject;
  tooltip_warns = 0;
  tooltip_text[0] = 0;
}

SMALL void wait_for_tooltip(void)
{
  if (tooltip_wait <= delay_frames()) tooltip_wait++;
  else if (tooltip_text[0]) tooltip_shown = 1;
}

SMALL void write_tooltip(int text) { _swprintf(tooltip_text, &DAT_00599970, (&texts)[text]); }

SMALL void write_tooltip_with_tribe(int text, int tribe)
{
  printf_internal(tooltip_text, (&texts)[text], game_state.tribe_names[tribe]);
}
