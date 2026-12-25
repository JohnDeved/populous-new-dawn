#include "../original.h"

// 004ee190
/* Remove the light of an object */

void remove_object_light(T_object *object)

{
  int iVar1;
  T_terrain_light *ptVar2;

  if ((object->flags2 & 0x4000000) != 0) {
    iVar1 = 0;
    ptVar2 = game_state.lights;
    while ((ptVar2->enabled & ptVar2->object_id == object->id) == 0) {
      iVar1 = iVar1 + 1;
      ptVar2 = ptVar2 + 1;
      if (0x31 < iVar1) {
        return;
      }
    }
    clear_terrain_light(ptVar2);
  }
  return;
}
