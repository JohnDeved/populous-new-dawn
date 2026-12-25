#include "../original.h"

// 0040bce0
/* Every building looks for attackers to answer */

undefined4 building_counterattack(char param_1)

{
  T_building *building;

  for (building = game_state.tribes[param_1].buildings; building != (T_building *)0x0;
      building = (T_building *)building->next_in_list) {
    tower_counterattack(building);
  }
  return 0;
}
