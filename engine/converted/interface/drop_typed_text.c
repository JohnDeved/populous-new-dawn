#include "menus.h"

// 004fea00
/* The end of typing with Esc: the text is as before */
void drop_typed_text(void)
{
  _wcscpy(typed_text, typed_text_before);
  end_typing(1);
}
