#include "../original.h"

// 004cec10
/* The 9 cells around a cell; those a boat or balloon cannot use become -1 */

undefined4 vehicle_cells_around(uint *param_1,ushort param_2,int param_3)

{
  char cVar1;
  char cVar2;
  ushort uVar3;
  char cVar4;
  char cVar5;
  int iVar6;
  undefined2 local_6;
  undefined4 local_4;

  *param_1 = (uint)param_2;
  PART(local_4,0,1) = (char)param_2;
  cVar4 = (char)local_4;
  cVar2 = (char)(param_2 >> 8);
  cVar5 = cVar2 + -2;
  PART(local_4,0,2) = CONCAT11(cVar5,(char)local_4 + -2);
  local_4 = (uint)(ushort)local_4;
  param_1[1] = local_4;
  local_4 = (uint)CONCAT11(cVar5,cVar4);
  param_1[2] = local_4;
  cVar1 = cVar4 + '\x02';
  local_4 = (uint)CONCAT11(cVar5,cVar1);
  param_1[3] = local_4;
  PART(local_4,0,2) = CONCAT11(cVar2,cVar1);
  local_4 = (uint)(ushort)local_4;
  param_1[4] = local_4;
  cVar5 = cVar2 + '\x02';
  PART(local_4,0,2) = CONCAT11(cVar5,cVar1);
  local_4 = (uint)(ushort)local_4;
  param_1[5] = local_4;
  local_4 = (uint)CONCAT11(cVar5,cVar4);
  param_1[6] = local_4;
  local_4 = (uint)CONCAT11(cVar5,cVar4 + -2);
  param_1[7] = local_4;
  PART(local_4,0,2) = CONCAT11(cVar2,cVar4 + -2);
  local_4 = (uint)(ushort)local_4;
  param_1[8] = local_4;
  if (param_3 == 1) {
    if ((terrain_categories
         [(&game_state.cells[0].category)[((param_2 & 0xfe) * 2 | param_2 & 0xfe00) * 4] & 0xf].kind
        & 2) == 0) {
      return 0;
    }
    iVar6 = 9;
    do {
      local_6 = (ushort)*param_1 & 0xfffe;
      uVar3 = local_6;
      PART(local_6,1,1) = (byte)(local_6 >> 8) & 0xfe;
      local_4 = CONCAT22((ushort)PART(local_6,1,1) << 8,uVar3 << 8);
      cVar5 = vehicle_can_float(0,&local_4);
      if (cVar5 == '\0') {
        *param_1 = 0xffffffff;
      }
      param_1 = param_1 + 1;
      iVar6 = iVar6 + -1;
    } while (iVar6 != 0);
  }
  else if (param_3 == 3) {
    iVar6 = 9;
    do {
      local_6 = (ushort)*param_1 & 0xfffe;
      uVar3 = local_6;
      PART(local_6,1,1) = (byte)(local_6 >> 8) & 0xfe;
      local_4 = CONCAT22((ushort)PART(local_6,1,1) << 8,uVar3 << 8);
      cVar5 = balloon_can_rest((T_vehicle *)0x0,(ushort *)&local_4);
      if (cVar5 == '\0') {
        *param_1 = 0xffffffff;
      }
      param_1 = param_1 + 1;
      iVar6 = iVar6 + -1;
    } while (iVar6 != 0);
  }
  return 1;
}
