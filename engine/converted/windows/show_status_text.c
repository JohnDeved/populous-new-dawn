#include "../original.h"

// 0047aa20
/* Show a line at the lower edge of the screen for some frames, with the name of another tribe */
void show_status_text(wchar_t *text, ushort frames, char tribe, byte kind)
{
  int ended = 0;
  status_flags |= 1;
  for (int i = 0; i < 79; i++) {
    ended |= text[i] == 0;
    status_line.text[i] = ended ? 0 : text[i];
  }
  status_line.text[79] = 0;
  status_text_time = frames;
  status_line.tribe = tribe == player_tribe || tribe == -1 ? -1 : DAT_008956ab[tribe];
  status_line.kind = kind;
}
