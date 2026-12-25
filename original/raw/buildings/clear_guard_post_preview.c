#include "../original.h"

// 004ba5d0
/* Remove the guard post preview */

void clear_guard_post_preview(void)

{
  if (guard_post_preview != (T_object *)0x0) {
    delete_object(guard_post_preview);
    guard_post_preview = (T_object *)0x0;
  }
  return;
}
