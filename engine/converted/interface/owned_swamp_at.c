#include "../original.h"

// 0049a220
/* Find a tribe's Swamp within one cell of a cell in both directions */

T_object * owned_swamp_at(undefined2 param_1,int param_2)

{
  T_object *poVar1;
  int iVar2;
  ushort local_6;
  byte local_4;
  byte bStack_3;
  byte local_2;
  byte bStack_1;

  poVar1 = swamps;
  do {
    if (poVar1 == (T_object *)0x0) {
      return (T_object *)0x0;
    }
    if (poVar1->tribe == param_2) {
      local_6 = CONCAT11((char)(poVar1->y >> 8),(char)(poVar1->x >> 8)) & 0xfefe;
      local_2 = (byte)param_1;
      local_4 = (byte)local_6;
      iVar2 = (uint)local_4 - (uint)local_2;
      if (iVar2 < 0) {
        iVar2 = (uint)local_2 - (uint)local_4;
      }
      if (0x80 < iVar2) {
        iVar2 = 0x100 - iVar2;
      }
      if (iVar2 < 4) {
        bStack_3 = (byte)(local_6 >> 8);
        bStack_1 = (byte)((ushort)param_1 >> 8);
        iVar2 = (uint)bStack_3 - (uint)bStack_1;
        if (iVar2 < 0) {
          iVar2 = (uint)bStack_1 - (uint)bStack_3;
        }
        if (0x80 < iVar2) {
          iVar2 = 0x100 - iVar2;
        }
        if (iVar2 < 4) {
          return poVar1;
        }
      }
    }
    poVar1 = poVar1->next_in_list;
  } while( true );
}
