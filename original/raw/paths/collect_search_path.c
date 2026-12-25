#include "../original.h"

// 00421960
/* Copy the route to the result as bytes, halve very long legs, cut it at the shore for orders done
   from a vehicle */

void collect_search_path(undefined1 *param_1)

{
  byte *pbVar1;
  byte *pbVar2;
  byte bVar3;
  byte bVar4;
  byte bVar5;
  T_path_node *ppVar6;
  undefined1 *puVar7;
  undefined1 *puVar8;
  T_path_node *ppVar9;
  uint uVar10;
  int iVar11;
  T_path_node *ppVar12;

  uVar10 = 0;
  DAT_006513db = 0;
  *param_1 = (undefined1)path_nodes[0].x;
  param_1[1] = (undefined1)path_nodes[0].y;
  param_1[2] = path_nodes[0].in_vehicle;
  param_1[4] = (undefined1)path_nodes[1].x;
  param_1[5] = (undefined1)path_nodes[1].y;
  param_1[6] = path_nodes[1].in_vehicle;
  puVar8 = param_1 + 8;
  param_1[0x408] = (undefined1)path_node_count;
  ppVar6 = path_nodes + 2;
  ppVar12 = path_nodes;
  if (path_node_count != 0) {
    do {
      ppVar9 = ppVar6;
      puVar7 = puVar8;
      if (ppVar12 != (T_path_node *)0x0) {
        iVar11 = ppVar9->x - ppVar12->x;
        if (iVar11 < 0) {
          iVar11 = ppVar12->x - ppVar9->x;
        }
        if (iVar11 < 0x80) {
          iVar11 = ppVar9->y - ppVar12->y;
          if (iVar11 < 0) {
            iVar11 = ppVar12->y - ppVar9->y;
          }
          if (iVar11 < 0x80) goto LAB_00421a1a;
        }
        puVar7 = puVar8 + 4;
        *puVar8 = (char)(ppVar9->x + ppVar12->x >> 1);
        puVar8[1] = (char)(ppVar9->y + ppVar12->y >> 1);
        puVar8[2] = ppVar9->in_vehicle;
        param_1[0x408] = param_1[0x408] + '\x01';
      }
LAB_00421a1a:
      uVar10 = uVar10 + 1;
      *puVar7 = (char)ppVar9->x;
      puVar8 = puVar7 + 4;
      puVar7[1] = (char)ppVar9->y;
      puVar7[2] = ppVar9->in_vehicle;
      ppVar6 = ppVar9 + 1;
      ppVar12 = ppVar9;
    } while (uVar10 < path_node_count);
  }
  bVar3 = param_1[0x408];
  if ((1 < bVar3) &&
     ((order_types
       [game_state.orders
        [*(ushort *)
          (PART(game_state,755280,4) + 0x8b + (uint)*(byte *)(PART(game_state,755280,4) + 0xa6) * 2)].
        command].flags & 0x4000) != 0)) {
    pbVar2 = param_1 + (uint)bVar3 * 4 + 4;
    pbVar1 = param_1 + (uint)bVar3 * 4;
    bVar4 = *pbVar2;
    if ((param_1[4] == bVar4) && (bVar5 = pbVar2[1], param_1[5] == bVar5)) {
      if ((pbVar2[2] == 0) && (pbVar1[2] == 1)) {
        iVar11 = (uint)bVar4 - (uint)*pbVar1;
        if (iVar11 < 0) {
          iVar11 = (uint)*pbVar1 - (uint)bVar4;
        }
        if (iVar11 < 3) {
          iVar11 = (uint)bVar5 - (uint)pbVar1[1];
          if (iVar11 < 0) {
            iVar11 = (uint)pbVar1[1] - (uint)bVar5;
          }
          if (iVar11 < 3) {
            param_1[0x408] = bVar3 - 1;
            DAT_006513db = 1;
            return;
          }
        }
      }
      else if ((2 < bVar3) && (((pbVar2[2] == 0 && (pbVar1[2] == 0)) && (pbVar1[-2] == 1)))) {
        iVar11 = (uint)bVar4 - (uint)pbVar1[-4];
        if (iVar11 < 0) {
          iVar11 = (uint)pbVar1[-4] - (uint)bVar4;
        }
        if (iVar11 < 3) {
          iVar11 = (uint)bVar5 - (uint)pbVar1[-3];
          if (iVar11 < 0) {
            iVar11 = (uint)pbVar1[-3] - (uint)bVar5;
          }
          if (iVar11 < 3) {
            param_1[0x408] = bVar3 - 2;
            DAT_006513db = 1;
          }
        }
      }
    }
  }
  return;
}
