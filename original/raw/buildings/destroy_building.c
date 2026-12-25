#include "../original.h"

// 00403820
/* Final removal of a building: free its ground, credit the attacker, remove the object */

void destroy_building(T_building *building)

{
  if ((building->flags3 & 0x40) == 0) {
    release_building(building);
    if (building->attacker != 0xff) {
      add_tribe_statistic(building->attacker,4,1);
    }
  }
  remove_object((T_object *)building);
  return;
}
