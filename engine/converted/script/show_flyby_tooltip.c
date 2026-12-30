#include "../original.h"

// 0044a030
/* Show the tooltip of a flyby event at its cell for the event's length */

void show_flyby_tooltip(int param_1)

{
  show_fixed_tooltip(*(undefined1 *)(param_1 + 1),*(undefined2 *)(param_1 + 2),PART(game_state,838528,2)
                    );
  return;
}
