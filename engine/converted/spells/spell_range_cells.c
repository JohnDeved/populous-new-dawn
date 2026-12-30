#include "../original.h"

// 004c2e00
/* Spell range in cells */

int spell_range_cells(T_object *object,uint param_2)

{
  int iVar1;

  iVar1 = spell_range(object,object->tribe,(byte)param_2);
  return (int)(iVar1 + (iVar1 >> 0x1f & 0x1ffU)) >> 9;
}
