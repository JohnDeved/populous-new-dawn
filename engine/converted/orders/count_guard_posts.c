#include "../original.h"

// 00503230
/* Recount guard posts and set the smoke interval, after loading */

void count_guard_posts(void)

{
  T_object *poVar1;

  guard_post_count = 0;
  for (poVar1 = secondary_objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
    if ((poVar1->class == 10) && (poVar1->model == 0x10)) {
      guard_post_count = guard_post_count + 1;
    }
  }
  guard_post_smoke_interval = 0;
  if ((int)guard_post_count < 0x21) {
    guard_post_smoke_interval = 8;
  }
  if ((int)guard_post_count < 0x16) {
    guard_post_smoke_interval = 4;
  }
  if ((int)guard_post_count < 0xd) {
    guard_post_smoke_interval = 2;
  }
  return;
}
