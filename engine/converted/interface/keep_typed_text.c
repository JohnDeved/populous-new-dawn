#include "menus.h"

// 004fe9a0
/* The end of typing, for example with Enter */
void keep_typed_text(void)
{
  if (typed_text_before) end_typing(0);
}
