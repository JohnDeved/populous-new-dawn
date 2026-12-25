#include "../original.h"

// 00416d70
/* Nonzero if two objects have the same tribe, allied tribes, or either has no tribe */

byte objects_allied(T_object *object,T_object *object2)

{
  byte bVar1;
  byte bVar2;

  bVar1 = object2->tribe;
  if (bVar1 != 0xff) {
    bVar2 = object->tribe;
    if (bVar2 != 0xff) {
      if (bVar2 != bVar1) {
        return game_state.alliances[(char)bVar1] & '\x01' << (bVar2 & 0x1f);
      }
      return 1;
    }
  }
  return 1;
}
