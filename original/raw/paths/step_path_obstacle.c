#include "../original.h"

// 004222d0
/* Move one of the two obstacle followers one step along the obstacle */

void step_path_obstacle(int param_1)

{
  byte *pbVar1;
  T_path_node *position;
  byte *pbVar2;
  uint uVar3;
  uint uVar4;
  bool bVar5;
  char cVar6;
  uint *puVar7;
  int iVar8;
  bool bVar9;
  T_path_node local_48;
  int local_3c;
  int local_38;
  uint local_34;
  uint local_30;
  undefined2 local_2c;
  uint local_28;
  uint local_24;
  byte local_20;
  undefined1 uStack_1f;
  int local_1c;
  struct __attribute__((packed)) { uint local_18; uint local_14; undefined2 local_10; } frame_18;
  T_path_node local_c;

  param_1 = param_1 * 0xa43;
  pbVar1 = path_followers + param_1;
  local_38 = 0;
  local_3c = 0;
  if (*(int *)(path_followers + param_1 + 0xa3e) != 3) goto LAB_00422938;
  if ((PART(game_state,755277,1) == '\0') ||
     ((PART(game_state,755278,1) != '\0' && (path_followers[param_1 + 0xa34] != 0)))) {
    DAT_006513d7 = 0;
  }
  else {
    DAT_006513d7 = 1;
  }
  iVar8 = 0;
  bVar5 = false;
  position = (T_path_node *)(path_followers + param_1 + 0xa2c);
  do {
    cVar6 = probe_path_step(position,*(int *)(path_followers + param_1 + 0xa3a),(int *)pbVar1);
    if (cVar6 == '\0') {
      bVar5 = true;
      break;
    }
    iVar8 = iVar8 + 1;
    local_38 = 1;
    *(uint *)(path_followers + param_1 + 0xa3a) =
         *(int *)(path_followers + param_1 + 0xa3a) - *(int *)(path_followers + param_1 + 0xa36) & 3
    ;
  } while (iVar8 < 4);
  if (!bVar5) {
    pbVar1 = path_followers + param_1 + 0xa3e;
    pbVar1[0] = 2;
    pbVar1[1] = 0;
    pbVar1[2] = 0;
    pbVar1[3] = 0;
    goto LAB_00422938;
  }
  local_1c = *(int *)(path_followers + param_1 + 0xa3a);
  if (DAT_006513dc == '\0') {
    position->x = position->x + path_directions[local_1c].x;
    *(int *)(path_followers + param_1 + 0xa30) =
         *(int *)(path_followers + param_1 + 0xa30) + path_directions[local_1c].y;
    local_28 = *(int *)(path_followers + param_1 + 0xa36) +
               *(int *)(path_followers + param_1 + 0xa3a) & 3;
    local_48.x = position->x;
    local_48.y = *(int *)(path_followers + param_1 + 0xa30);
    local_48.in_vehicle = (path_followers + param_1 + 0xa34)[0];
    PART(local_48,9,1) = (path_followers + param_1 + 0xa34)[1];
    uVar3 = *(uint *)(path_followers + param_1 + 0x14);
    uVar4 = *(uint *)(path_followers + param_1 + 0x18);
    frame_18.local_10 = *(undefined2 *)(path_followers + param_1 + 0x1c);
    local_34 = *(uint *)(path_followers + param_1 + 0xa22);
    local_30 = *(uint *)(path_followers + param_1 + 0xa26);
    local_2c = *(undefined2 *)(path_followers + param_1 + 0xa2a);
    if ((PART(game_state,755277,1) == '\0') ||
       ((PART(game_state,755278,1) != '\0' && (path_followers[param_1 + 0xa34] != 0)))) {
      DAT_006513d7 = 0;
    }
    else {
      DAT_006513d7 = 1;
    }
    frame_18.local_18 = uVar3;
    frame_18.local_14 = uVar4;
    cVar6 = probe_path_step(&local_48,local_28,(int *)pbVar1);
    if (cVar6 == '\0') {
      local_38 = 1;
      *(uint *)(path_followers + param_1 + 0xa3a) = local_28;
      if (DAT_006513dc != '\0') {
        bVar5 = false;
        local_28 = local_48.x;
        bVar9 = local_48.in_vehicle != 0;
        local_24 = local_48.y;
        local_20 = local_48.in_vehicle;
        uStack_1f = PART(local_48,9,1);
        if ((bVar9) && ((char)frame_18.local_10 == '\0')) {
          local_28 = local_48.x & 0xfffffffe;
          local_24 = local_48.y & 0xfffffffe;
          frame_18.local_18 = (uint)(CONCAT21((ushort)(byte)local_24 << 8,(char)local_48.x) & 0xfffffe) << 8;
          cVar6 = vehicle_can_land(*(undefined4 *)(path_followers + param_1 + 4),&frame_18.local_18);
          if (cVar6 != '\0') {
            iVar8 = 0;
            puVar7 = &DAT_00651370;
            do {
              if ((*puVar7 == local_28) && (puVar7[1] == local_24)) {
                bVar5 = true;
                break;
              }
              iVar8 = iVar8 + 1;
              puVar7 = (uint *)((int)puVar7 + 10);
            } while (iVar8 < 8);
          }
        }
        if (bVar5) {
          iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
          local_3c = 1;
          *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = local_48.x;
          *(int *)(pbVar1 + iVar8 * 10 + 0x22) = local_48.y;
          (pbVar1 + iVar8 * 10 + 0x26)[0] = local_48.in_vehicle;
          (pbVar1 + iVar8 * 10 + 0x26)[1] = PART(local_48,9,1);
          *(int *)(path_followers + param_1 + 0xa1e) =
               *(int *)(path_followers + param_1 + 0xa1e) + 1;
          position->x = *(int *)(path_followers + param_1 + 0x14);
          *(undefined4 *)(path_followers + param_1 + 0xa30) =
               *(undefined4 *)(path_followers + param_1 + 0x18);
          *(undefined2 *)(path_followers + param_1 + 0xa34) =
               *(undefined2 *)(path_followers + param_1 + 0x1c);
          goto LAB_00422421;
        }
        if (local_48.in_vehicle == 0) {
          pbVar2 = path_followers + param_1 + 4;
          pbVar2[0] = 0;
          pbVar2[1] = 0;
          pbVar2[2] = 0;
          pbVar2[3] = 0;
        }
      }
    }
    if (local_38 != 0) {
      iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
      local_3c = 1;
      *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
      *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) =
           *(undefined4 *)(path_followers + param_1 + 0xa30);
      *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) =
           *(undefined2 *)(path_followers + param_1 + 0xa34);
      *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
      path_followers[param_1 + 0xa42] = 1;
      switch(local_1c) {
      case 0:
        if ((int)uVar4 < local_48.y) {
LAB_004226bf:
          path_followers[param_1 + 0xa42] = 0;
        }
        break;
      case 1:
        if ((int)uVar3 < local_48.x) goto LAB_004226bf;
        break;
      case 2:
        if (local_48.y < (int)uVar4) goto LAB_004226bf;
        break;
      case 3:
        if (local_48.x < (int)uVar3) goto LAB_004226bf;
      }
    }
    if ((local_48.x != uVar3) || (local_48.y != uVar4)) {
      if (local_48.in_vehicle != 0) {
        iVar8 = local_48.x - uVar3;
        if (iVar8 < 0) {
          iVar8 = uVar3 - local_48.x;
        }
        if (iVar8 < 2) {
          iVar8 = local_48.y - uVar4;
          if (iVar8 < 0) {
            iVar8 = uVar4 - local_48.y;
          }
          if (iVar8 < 2) goto LAB_00422421;
        }
      }
      if (path_followers[param_1 + 0xa42] != 0) {
        switch(*(int *)(path_followers + param_1 + 0xa3a)) {
        case 0:
          if ((int)uVar4 < local_48.y) goto LAB_004228d7;
          break;
        case 1:
          if ((int)uVar3 < local_48.x) goto LAB_004228d7;
          break;
        case 2:
          if (local_48.y < (int)uVar4) goto LAB_004228d7;
          break;
        case 3:
          if (local_48.x < (int)uVar3) goto LAB_004228d7;
        }
        switch(*(int *)(path_followers + param_1 + 0xa36) +
               *(int *)(path_followers + param_1 + 0xa3a) & 3) {
        case 0:
          if (local_48.y < (int)uVar4) goto LAB_004228d7;
          break;
        case 1:
          if (local_48.x < (int)uVar3) goto LAB_004228d7;
          break;
        case 2:
          if ((int)uVar4 < local_48.y) goto LAB_004228d7;
          break;
        case 3:
          if ((int)uVar3 < local_48.x) goto LAB_004228d7;
        }
        if ((int)local_34 < (int)uVar3) {
          if (((int)(local_34 - 1) <= local_48.x) && (local_48.x <= (int)(uVar3 + 1))) {
LAB_004227d4:
            if ((int)local_30 < (int)uVar4) {
              if (((int)(local_30 - 1) <= local_48.y) && (local_48.y <= (int)(uVar4 + 1))) {
LAB_00422815:
                if ((local_34 != local_48.x) || (local_30 != local_48.y)) {
                  local_c.x = local_48.x;
                  local_c.y = local_48.y;
                  local_c.in_vehicle = local_48.in_vehicle;
                  PART(local_c,9,1) = PART(local_48,9,1);
                  if ((PART(game_state,755277,1) == '\0') ||
                     ((PART(game_state,755278,1) != '\0' && (path_followers[param_1 + 0xa34] != 0)))) {
                    DAT_006513d7 = 0;
                  }
                  else {
                    DAT_006513d7 = 1;
                  }
                  cVar6 = probe_path_step(&local_c,local_1c,(int *)pbVar1);
                  if (cVar6 == '\0') {
                    local_c.x = local_c.x +
                                path_directions[*(int *)(path_followers + param_1 + 0xa3a)].x;
                    local_c.y = local_c.y +
                                path_directions[*(int *)(path_followers + param_1 + 0xa3a)].y;
                    if (((local_c.x == uVar3) || (local_c.y == uVar4)) ||
                       (cVar6 = probe_path_step(&local_c,local_1c,(int *)pbVar1), cVar6 == '\0'))
                    goto LAB_00422421;
                  }
                }
              }
            }
            else if (((int)local_30 <= (int)uVar4) ||
                    ((local_48.y <= (int)(local_30 + 1) && ((int)(uVar4 - 1) <= local_48.y))))
            goto LAB_00422815;
          }
        }
        else if (((int)local_34 <= (int)uVar3) ||
                ((local_48.x <= (int)(local_34 + 1) && ((int)(uVar3 - 1) <= local_48.x))))
        goto LAB_004227d4;
      }
LAB_004228d7:
      if (((DAT_006513d9 != '\0') && (PART(path_followers,5231,4) == PART(path_followers,2604,4))) &&
         (PART(path_followers,5235,4) == PART(path_followers,2608,4))) {
        if ((PART(path_followers,5245,4) + 2 & 3) == PART(path_followers,2618,4)) {
          DAT_006513da = 1;
          path_followers[0xa3e] = 2;
          path_followers[0xa3f] = 0;
          path_followers[0xa40] = 0;
          path_followers[0xa41] = 0;
          path_followers[0x1481] = 2;
          path_followers[0x1482] = 0;
          path_followers[0x1483] = 0;
          path_followers[0x1484] = 0;
        }
        else {
          DAT_006513d9 = '\0';
        }
      }
      goto LAB_00422938;
    }
  }
  else {
    iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
    local_3c = 1;
    *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
    *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) = *(undefined4 *)(path_followers + param_1 + 0xa30);
    *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) = *(undefined2 *)(path_followers + param_1 + 0xa34);
    *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
    iVar8 = *(int *)(path_followers + param_1 + 0xa3a);
    position->x = position->x + path_directions[iVar8].x;
    *(int *)(path_followers + param_1 + 0xa30) =
         *(int *)(path_followers + param_1 + 0xa30) + path_directions[iVar8].y;
    *(bool *)(param_1 + 0x64fede) = path_followers[param_1 + 0xa34] == 0;
    iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
    *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
    *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) = *(undefined4 *)(path_followers + param_1 + 0xa30);
    *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) = *(undefined2 *)(path_followers + param_1 + 0xa34);
    *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
  }
LAB_00422421:
  pbVar2 = path_followers + param_1 + 0xa3e;
  pbVar2[0] = 1;
  pbVar2[1] = 0;
  pbVar2[2] = 0;
  pbVar2[3] = 0;
  if (local_38 == 0) {
    iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
    local_3c = 1;
    *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
    *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) = *(undefined4 *)(path_followers + param_1 + 0xa30);
    *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) = *(undefined2 *)(path_followers + param_1 + 0xa34);
    *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
  }
LAB_00422938:
  if ((local_3c != 0) &&
     ((uint)(int)(short)PART(game_state,755270,2) <=
      *(int *)(path_followers + param_1 + 0xa1e) + path_node_count)) {
    pbVar1 = path_followers + param_1 + 0xa3e;
    pbVar1[0] = 2;
    pbVar1[1] = 0;
    pbVar1[2] = 0;
    pbVar1[3] = 0;
  }
  return;
}
