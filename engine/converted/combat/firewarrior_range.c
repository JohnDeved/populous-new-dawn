#include "../original.h"

// 005200f0
/* Range of a Firewarrior in cells across, with height, tower and final battle */

uint firewarrior_range(T_object *object)

{
  int iVar1;
  uint uVar2;
  T_object *poVar3;

  if (((byte)game_state.game_flags & 2) == 0) {
    iVar1 = (int)(short)((int)((int)object->height + ((int)object->height >> 0x1f & 0x7fU)) >> 7);
    if (iVar1 < 0) {
      iVar1 = 0;
    }
    if (7 < iVar1) {
      iVar1 = 7;
    }
    uVar2 = (int)(range_height_factors[iVar1] * (uint)person_types[6].idle_range +
                 ((int)(range_height_factors[iVar1] * (uint)person_types[6].idle_range) >> 0x1f &
                 0xffU)) >> 8;
    poVar3 = building_at_person(object,'\x04');
    if (poVar3 != (T_object *)0x0) {
      uVar2 = uVar2 + 4;
    }
    return uVar2 | 1;
  }
  return 0x13;
}
