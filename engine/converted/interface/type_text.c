#include "menus.h"

// 004fe8d0
/* Let the player change a text of so many letters. `done` hears of the end */
void type_text(wchar_t *text, int room, int flags, void *done)
{
  if (enter_used == 1) {
    enter_used = 0;
    return;
  }
  if (typed_text) keep_typed_text();
  int letters = 0;
  while (text[letters]) letters++;
  typed_text_before = malloc_1(2 * letters + 4);
  _wcscpy(typed_text_before, text);
  typed_text = text;
  typed_text_room = room;
  typed_text_flags = flags;
  typed_text_done = done;
}
