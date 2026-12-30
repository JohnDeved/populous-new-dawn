#include "../original.h"

// 00431110
/* A tab looks pressed for one picture. The original also draws the tabs, which happens outside */
void draw_message_tabs(void)
{
  if (session_flags & 4 || !message_count) return;
  for (T_message *message = youngest_message; message; message = message->younger_first_next)
    message->flags &= ~2;
}
