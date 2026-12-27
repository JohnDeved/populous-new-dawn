#include "credits.h"

enum { FIRST_HEADING = 1071 };  // text

static T_credit *new_credit(void)
{
  T_credit *entry = operator_new(sizeof(T_credit));
  entry->heading = 0;
  entry->name = 0;
  entry->next = 0;
  return entry;
}

// 004a99d0
/* Read credits.txt: a number is a heading, every other line a name */
void load_credits(void)
{
  struct __attribute__((packed)) { uint handle; int done; } frame;
  credits_y = (short)screen_height + 1;
  clear_mouse_buttons();
  if (credits_loaded == 1) return;
  credits_loaded = 1;
  if (open_file(&frame.handle, "data\\credits.txt", 0x80000001)) return;
  // Letters grow from one byte to two, so the file waits in the second half
  int size = get_file_size(frame.handle);
  ushort *text = operator_new(2 * size);
  uint8_t *file = (uint8_t *)text + size;
  read_file(frame.handle, file, size, &frame.done);
  close_handle(frame.handle);
  T_credit *entry = credits = new_credit();
  for (int at = 0; at < size;) {
    ushort letter = file[at];
    if (letter >= '0' && letter <= '9') {
      ushort number = 0;
      for (; at < size && file[at] >= '0' && file[at] <= '9'; at++) number = number * 10 + file[at] - '0';
      entry->heading = FIRST_HEADING + number;
      continue;
    }
    if (letter == '\r') {
      if (entry->name) entry = entry->next = new_credit();
    } else if (letter >= ' ') {
      if (!entry->name) {
        *text++ = 0;
        entry->name = text;
      }
      *text++ = letter;
    }
    at++;
  }
  *text = 0;
}
