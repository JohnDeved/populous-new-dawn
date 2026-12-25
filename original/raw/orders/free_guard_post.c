#include "../original.h"

// 00503080
/* Free a guard post object, recount the posts and stop its sound */

void free_guard_post(T_object *post)

{
  if (guard_post_count != 0) {
    guard_post_count = guard_post_count - 1;
  }
  free_secondary_object(post);
  evict_guard_posts(post);
  if ((post->flags4 & 0x10) != 0) {
    stop_object_sound(0xc0,post);
  }
  return;
}
