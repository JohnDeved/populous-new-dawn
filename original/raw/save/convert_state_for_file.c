#include "../original.h"

// 004434e0
/* Turn pointers and the clock of the state block into their file form before saving (1) and back
   afterwards or after loading (0) */

void convert_state_for_file(char for_file)

{
  if (for_file == 0) {
    link_task_producers();
    game_state.walk_map_pointer = 0x96aaba;
  }
  if ((session_flags & 2) == 0) {
    swap_clock_form();
  }
  convert_timber_links(for_file);
}
