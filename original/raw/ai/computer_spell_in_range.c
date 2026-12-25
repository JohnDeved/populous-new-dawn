#include "../original.h"

// 004f3040
/* Test whether a cell is within the range of a spell cast by a Shaman */

uint computer_spell_in_range(T_object *object,uint param_2,uint param_3)

{
  int iVar1;
  int iVar2;
  undefined2 unaff_retaddr;

  iVar1 = cell_distance_squared
                    (param_2,CONCAT22(unaff_retaddr,
                                      CONCAT11((char)(object->y >> 8),(char)(object->x >> 8))) &
                             0xfffffefe);
  iVar2 = spell_range_cells(object,param_3);
  return iVar1 <= iVar2 * iVar2 + 2;
}
