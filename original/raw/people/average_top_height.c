#include "../original.h"

// 004484a0
/* Mean top height of 3 x 3 cells, at least that of the middle cell */

short average_top_height(ushort x,ushort y)

{
  short sVar1;
  short sVar2;
  short sVar3;
  short sVar4;
  short sVar5;
  short sVar6;
  short sVar7;
  short sVar8;
  int iVar9;
  int iVar10;
  ushort uVar11;

  uVar11 = y - 0x200;
  sVar1 = cell_top_height(x - 0x200,uVar11);
  sVar2 = cell_top_height(x,uVar11);
  sVar3 = cell_top_height(x + 0x200,uVar11);
  sVar4 = cell_top_height(x + 0x200,y);
  sVar5 = cell_top_height(x,y);
  iVar10 = (int)sVar5;
  uVar11 = y + 0x200;
  sVar5 = cell_top_height(x - 0x200,y);
  sVar6 = cell_top_height(x - 0x200,uVar11);
  sVar7 = cell_top_height(x,uVar11);
  sVar8 = cell_top_height(x + 0x200,uVar11);
  iVar9 = ((int)sVar8 +
          (int)sVar1 + (int)sVar2 + (int)sVar3 + (int)sVar4 + iVar10 + (int)sVar5 + (int)sVar6 +
          (int)sVar7) / 9;
  if (iVar9 < iVar10) {
    iVar9 = iVar10;
  }
  return iVar9;
}
