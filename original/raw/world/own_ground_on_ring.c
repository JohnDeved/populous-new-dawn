#include "../original.h"

// 0044eca0
/* Test the cells of a square ring for a tribe's buildings or reincarnation site */

undefined4 own_ground_on_ring(undefined2 param_1,undefined4 param_2,int param_3)

{
  int iVar1;
  int iVar2;
  int iVar3;
  undefined2 unaff_retaddr;
  undefined2 uStack_2;

  iVar1 = param_3 * 2;
  iVar3 = 0;
  PART(uStack_2,0,1) = (char)param_1;
  PART(uStack_2,1,1) = (char)((ushort)param_1 >> 8);
  uStack_2 = CONCAT11(PART(uStack_2,1,1) + (char)param_3 * -2,(char)uStack_2 + (char)param_3 * -2);
  if (0 < iVar1) {
    do {
      uStack_2 = CONCAT11(PART(uStack_2,1,1),(char)uStack_2 + '\x02');
      iVar2 = cell_belongs_to_tribe(CONCAT22(unaff_retaddr,uStack_2),param_2);
      if (iVar2 != 0) {
        return 1;
      }
      iVar3 = iVar3 + 1;
    } while (iVar1 - iVar3 != 0 && iVar3 <= iVar1);
  }
  iVar3 = 0;
  if (0 < iVar1) {
    do {
      uStack_2 = CONCAT11(PART(uStack_2,1,1) + '\x02',(char)uStack_2);
      iVar2 = cell_belongs_to_tribe(CONCAT22(unaff_retaddr,uStack_2),param_2);
      if (iVar2 != 0) {
        return 1;
      }
      iVar3 = iVar3 + 1;
    } while (iVar1 - iVar3 != 0 && iVar3 <= iVar1);
  }
  iVar3 = 0;
  if (0 < iVar1) {
    do {
      uStack_2 = CONCAT11(PART(uStack_2,1,1),(char)uStack_2 + -2);
      iVar2 = cell_belongs_to_tribe(CONCAT22(unaff_retaddr,uStack_2),param_2);
      if (iVar2 != 0) {
        return 1;
      }
      iVar3 = iVar3 + 1;
    } while (iVar1 - iVar3 != 0 && iVar3 <= iVar1);
  }
  iVar3 = 0;
  if (0 < iVar1) {
    do {
      uStack_2 = CONCAT11(PART(uStack_2,1,1) + -2,(char)uStack_2);
      iVar2 = cell_belongs_to_tribe(CONCAT22(unaff_retaddr,uStack_2),param_2);
      if (iVar2 != 0) {
        return 1;
      }
      iVar3 = iVar3 + 1;
    } while (iVar1 - iVar3 != 0 && iVar3 <= iVar1);
  }
  return 0;
}
