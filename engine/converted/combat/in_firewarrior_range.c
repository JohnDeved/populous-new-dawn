#include "../original.h"

// 00520170
/* Test two objects against the Firewarrior range as a circle */

bool in_firewarrior_range(T_object *object,T_object *object2)

{
  int iVar1;
  int iVar2;
  uint uVar3;
  T_object *poVar4;
  undefined2 unaff_retaddr;
  undefined4 local_4;

  local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)(object2->x >> 8)) & 0xfffffffe;
  local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)(object2->y >> 8),(undefined1)local_4)) &
            0xfffffeff;
  iVar1 = half_cell_distance_squared
                    (CONCAT22(unaff_retaddr,CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)))
                     & 0xfffffefe,local_4);
  if (((byte)game_state.game_flags & 2) == 0) {
    iVar2 = (int)(short)((int)((int)object->height + ((int)object->height >> 0x1f & 0x7fU)) >> 7);
    if (iVar2 < 0) {
      iVar2 = 0;
    }
    if (7 < iVar2) {
      iVar2 = 7;
    }
    uVar3 = (int)(range_height_factors[iVar2] * (uint)person_types[6].idle_range +
                 ((int)(range_height_factors[iVar2] * (uint)person_types[6].idle_range) >> 0x1f &
                 0xffU)) >> 8;
    poVar4 = building_at_person(object,'\x04');
    if (poVar4 != (T_object *)0x0) {
      uVar3 = uVar3 + 4;
    }
    uVar3 = uVar3 | 1;
  }
  else {
    uVar3 = 0x13;
  }
  return iVar1 <= (int)(uVar3 * uVar3);
}
