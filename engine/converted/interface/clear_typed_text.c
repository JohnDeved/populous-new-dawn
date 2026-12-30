#include "../original.h"

// 004fdb80
/* No text is typed */
void clear_typed_text(void)
{
  typed_text = typed_text_before = typed_text_done = 0;
  typed_text_room = 0;
}
