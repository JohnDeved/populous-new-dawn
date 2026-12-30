#include "../original.h"

// 0050b110
/* The 8 neighbours of a cell and the cell itself */

void neighbour_cells(undefined2 *param_1,int *param_2)

{
  char cVar1;
  char cVar2;
  char cVar3;
  ushort uVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  char cVar11;
  undefined2 local_12;
  ushort local_10;

  local_10 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8)) & 0xfefe;
  PART(local_12,0,1) = (char)local_10;
  cVar3 = (char)local_12;
  PART(local_12,1,1) = (char)(local_10 >> 8);
  cVar11 = PART(local_12,1,1);
  PART(local_12,1,1) = PART(local_12,1,1) + '\x02';
  local_12 = CONCAT11(PART(local_12,1,1),(char)local_12 + -2);
  uVar4 = local_12;
  local_12 = CONCAT11(PART(local_12,1,1),cVar3);
  uVar5 = local_12;
  cVar1 = cVar3 + '\x02';
  local_12 = CONCAT11(PART(local_12,1,1),cVar1);
  uVar6 = local_12;
  local_12 = CONCAT11(cVar11,cVar1);
  uVar7 = local_12;
  cVar2 = cVar11 + -2;
  local_12 = CONCAT11(cVar2,cVar1);
  uVar8 = local_12;
  *(ushort *)(param_2 + 1) = uVar4;
  *(ushort *)(param_2 + 3) = uVar5;
  local_12 = CONCAT11(cVar2,cVar3);
  uVar9 = local_12;
  *(ushort *)(param_2 + 5) = uVar6;
  *(ushort *)(param_2 + 7) = uVar7;
  local_12 = CONCAT11(cVar2,cVar3 + -2);
  uVar10 = local_12;
  *(ushort *)(param_2 + 9) = uVar8;
  *(ushort *)(param_2 + 0xb) = uVar9;
  local_12 = CONCAT11(cVar11,cVar3 + -2);
  *(ushort *)(param_2 + 0xd) = uVar10;
  *(ushort *)(param_2 + 0xf) = local_12;
  *(ushort *)(param_2 + 0x11) = local_10;
  *param_2 = ((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 4 + 0x8a03e4;
  param_2[2] = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
  param_2[4] = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
  param_2[6] = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
  param_2[8] = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
  param_2[10] = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
  param_2[0xc] = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
  param_2[0xe] = ((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 4 + 0x8a03e4;
  param_2[0x10] = ((local_10 & 0xfe) * 2 | local_10 & 0xfe00) * 4 + 0x8a03e4;
  return;
}
