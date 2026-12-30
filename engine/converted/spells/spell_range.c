#include "../original.h"

// 004c2e30
/* Spell range: table value x height factor, plus a third on a tower */

int spell_range(T_object *object,char param_2,byte param_3)

{
  short sVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  undefined2 local_2;

  if ((game_state.tribes[param_2].flags & 0x80000) == 0) {
    if (((byte)game_state.game_flags & 0x20) != 0) {
      return spell_table[param_3].shaping_range;
    }
    sVar1 = object->height;
    iVar3 = (int)(short)((int)((int)sVar1 + ((int)sVar1 >> 0x1f & 0x7fU)) >> 7);
    if (iVar3 < 0) {
      iVar3 = 0;
    }
    iVar4 = iVar3;
    if (7 < iVar3) {
      iVar4 = 7;
    }
    if (iVar3 < 7) {
      iVar3 = ((int)sVar1 + iVar4 * -0x80) * 0x100;
      iVar3 = ((int)(iVar3 + (iVar3 >> 0x1f & 0x7fU)) >> 7) *
              (spell_height_factors[iVar4 + 1] - spell_height_factors[iVar4]);
      iVar4 = ((int)(iVar3 + (iVar3 >> 0x1f & 0xffU)) >> 8) + spell_height_factors[iVar4];
    }
    else {
      iVar4 = spell_height_factors[iVar4];
    }
    iVar4 = iVar4 * spell_table[param_3].range;
    iVar4 = iVar4 + (iVar4 >> 0x1f & 0xffU);
    iVar3 = iVar4 >> 8;
    if ((object->flags2 & 0x800000) != 0) {
      local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
      poVar2 = object_by_id
               [(&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] &
                0x3ff];
      if ((((poVar2 != (T_object *)0x0) && (poVar2->class == 2)) && (poVar2->model == 4)) &&
         (poVar2->state == 2)) {
        return iVar3 + (int)(CONCAT44(iVar4 >> 0x1f,iVar3) / 3);
      }
    }
  }
  else {
    iVar3 = 0xfffffff;
  }
  return iVar3;
}
