#include "../original.h"

// 004229a0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Append the points of an obstacle follower to the route; 0 when it is full */

undefined4 append_obstacle_path(int param_1)

{
  int iVar1;
  byte bVar2;
  undefined4 uVar3;
  T_path_node *ppVar4;
  byte *pbVar5;
  byte *pbVar6;
  int iVar7;
  int iVar8;

  iVar8 = 0;
  param_1 = param_1 * 0xa43;
  uVar3 = 1;
  iVar1 = *(int *)(path_followers + param_1 + 0xa1e);
  ppVar4 = path_nodes + path_node_count + 2;
  iVar7 = (int)(short)PART(game_state,755270,2);
  pbVar5 = (byte *)0x0;
  pbVar6 = path_followers + param_1 + 0x1e;
  if (0 < iVar1) {
    do {
      if (iVar7 <= (int)path_node_count) {
        uVar3 = 0;
        break;
      }
      if (((pbVar5 == (byte *)0x0) || (*(int *)pbVar5 != *(int *)pbVar6)) ||
         (*(int *)(pbVar5 + 4) != *(int *)(pbVar6 + 4))) {
        ppVar4->x = *(int *)pbVar6;
        path_node_count = path_node_count + 1;
        ppVar4->y = *(int *)(pbVar6 + 4);
        bVar2 = pbVar6[9];
        ppVar4->in_vehicle = pbVar6[8];
        ppVar4->field_0x9 = bVar2;
        ppVar4 = ppVar4 + 1;
      }
      iVar8 = iVar8 + 1;
      pbVar5 = pbVar6;
      pbVar6 = pbVar6 + 10;
    } while (iVar8 < iVar1);
  }
  (*(uint32_t *)&DAT_0064f4a4) = *(undefined4 *)(path_followers + param_1 + 4);
  return uVar3;
}
