#include "../original.h"

// 004f30a0
/* Script command 1106: signed (dx + dy) / 2 to the first finished building of a model within r
   cells, else 0 */

int building_offset_near(T_tribe *tribe,int param_2,int param_3,uint param_4,int param_5)

{
  T_building *pbVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  ushort local_4;
  byte bStack_1;

  pbVar1 = tribe->buildings;
  do {
    if (pbVar1 == (T_building *)0x0) {
      return 0;
    }
    if ((pbVar1->model == param_4) && (pbVar1->state == 2)) {
      local_4 = CONCAT11((char)(pbVar1->y >> 8),(char)(pbVar1->x >> 8)) & 0xfefe;
      iVar2 = (uint)(byte)local_4 - param_2;
      if (iVar2 < -0x80) {
        iVar2 = iVar2 + 0x100;
      }
      else if (0x80 < iVar2) {
        iVar2 = iVar2 + -0x100;
      }
      iVar3 = iVar2;
      if (iVar2 < 0) {
        iVar3 = -iVar2;
      }
      if (iVar3 <= param_5) {
        bStack_1 = (byte)(local_4 >> 8);
        iVar3 = (uint)bStack_1 - param_3;
        if (iVar3 < -0x80) {
          iVar3 = iVar3 + 0x100;
        }
        else if (0x80 < iVar3) {
          iVar3 = iVar3 + -0x100;
        }
        iVar4 = iVar3;
        if (iVar3 < 0) {
          iVar4 = -iVar3;
        }
        if (iVar4 <= param_5) {
          return (iVar3 + iVar2) / 2;
        }
      }
    }
    pbVar1 = (T_building *)pbVar1->next_in_list;
  } while( true );
}
