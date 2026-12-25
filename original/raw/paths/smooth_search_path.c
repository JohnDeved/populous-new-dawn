#include "../original.h"

// 00421b70
/* Drop route points that a clear straight line can skip, up to four at once, until nothing changes
    */

undefined1 smooth_search_path(T_path_node *nodes,uint first)

{
  bool again;
  undefined1 changed;
  int skip;
  T_path_node *to;
  T_path_node *kept;
  T_path_node from;
  uint at;
  uint count;

  changed = 0;
  do {
    count = first;
    if (first == 0) {
      from = nodes[0];
    }
    else {
      from = nodes[first + 1];
    }
    again = false;
    if (first < (uint)nodes[0x102].x) { /* behind the points: their number */
      kept = nodes + first + 2;
      at = first;
      do {
        skip = 4;
        to = nodes + at + 6;
        do {
          if (((at + skip < (uint)nodes[0x102].x) && (to->in_vehicle == from.in_vehicle)) &&
             (path_segment_clear(&from,to,from.in_vehicle) != '\0')) {
            at = at + skip;
            again = true;
            changed = 1;
            goto next;
          }
          to = to + -1;
          skip = skip + -1;
        } while (skip != 0);
        *kept = nodes[at + 2];
        from = *kept;
        at = at + 1;
        count = count + 1;
        kept = kept + 1;
next:   ;
      } while (at < (uint)nodes[0x102].x);
    }
    nodes[0x102].x = count;
    if (!again) {
      return changed;
    }
  } while( true );
}
