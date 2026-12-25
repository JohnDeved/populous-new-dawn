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
  struct __attribute__((packed)) { T_path_node local_48; char gap_3c[2]; int local_3c; int local_38; uint local_34; uint local_30; undefined2 local_2c; char gap_28[2]; uint local_28; uint local_24; byte local_20; undefined1 uStack_1f; char gap_1c[2]; int local_1c; uint local_18; uint local_14; undefined2 local_10; char gap_c[2]; T_path_node local_c; char tail[2]; } frame_48;

  param_1 = param_1 * 0xa43;
  pbVar1 = path_followers + param_1;
  frame_48.local_38 = 0;
  frame_48.local_3c = 0;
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
    frame_48.local_38 = 1;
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
  frame_48.local_1c = *(int *)(path_followers + param_1 + 0xa3a);
  if (DAT_006513dc == '\0') {
    position->x = position->x + path_directions[frame_48.local_1c].x;
    *(int *)(path_followers + param_1 + 0xa30) =
         *(int *)(path_followers + param_1 + 0xa30) + path_directions[frame_48.local_1c].y;
    frame_48.local_28 = *(int *)(path_followers + param_1 + 0xa36) +
               *(int *)(path_followers + param_1 + 0xa3a) & 3;
    frame_48.local_48.x = position->x;
    frame_48.local_48.y = *(int *)(path_followers + param_1 + 0xa30);
    frame_48.local_48.in_vehicle = (path_followers + param_1 + 0xa34)[0];
    PART(frame_48.local_48,9,1) = (path_followers + param_1 + 0xa34)[1];
    uVar3 = *(uint *)(path_followers + param_1 + 0x14);
    uVar4 = *(uint *)(path_followers + param_1 + 0x18);
    frame_48.local_10 = *(undefined2 *)(path_followers + param_1 + 0x1c);
    frame_48.local_34 = *(uint *)(path_followers + param_1 + 0xa22);
    frame_48.local_30 = *(uint *)(path_followers + param_1 + 0xa26);
    frame_48.local_2c = *(undefined2 *)(path_followers + param_1 + 0xa2a);
    if ((PART(game_state,755277,1) == '\0') ||
       ((PART(game_state,755278,1) != '\0' && (path_followers[param_1 + 0xa34] != 0)))) {
      DAT_006513d7 = 0;
    }
    else {
      DAT_006513d7 = 1;
    }
    frame_48.local_18 = uVar3;
    frame_48.local_14 = uVar4;
    cVar6 = probe_path_step(&frame_48.local_48,frame_48.local_28,(int *)pbVar1);
    if (cVar6 == '\0') {
      frame_48.local_38 = 1;
      *(uint *)(path_followers + param_1 + 0xa3a) = frame_48.local_28;
      if (DAT_006513dc != '\0') {
        bVar5 = false;
        frame_48.local_28 = frame_48.local_48.x;
        bVar9 = frame_48.local_48.in_vehicle != 0;
        frame_48.local_24 = frame_48.local_48.y;
        frame_48.local_20 = frame_48.local_48.in_vehicle;
        frame_48.uStack_1f = PART(frame_48.local_48,9,1);
        if ((bVar9) && ((char)frame_48.local_10 == '\0')) {
          frame_48.local_28 = frame_48.local_48.x & 0xfffffffe;
          frame_48.local_24 = frame_48.local_48.y & 0xfffffffe;
          frame_48.local_18 = (uint)(CONCAT21((ushort)(byte)frame_48.local_24 << 8,(char)frame_48.local_48.x) & 0xfffffe) << 8;
          cVar6 = vehicle_can_land(*(undefined4 *)(path_followers + param_1 + 4),&frame_48.local_18);
          if (cVar6 != '\0') {
            iVar8 = 0;
            puVar7 = &DAT_00651370;
            do {
              if ((*puVar7 == frame_48.local_28) && (puVar7[1] == frame_48.local_24)) {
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
          frame_48.local_3c = 1;
          *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = frame_48.local_48.x;
          *(int *)(pbVar1 + iVar8 * 10 + 0x22) = frame_48.local_48.y;
          (pbVar1 + iVar8 * 10 + 0x26)[0] = frame_48.local_48.in_vehicle;
          (pbVar1 + iVar8 * 10 + 0x26)[1] = PART(frame_48.local_48,9,1);
          *(int *)(path_followers + param_1 + 0xa1e) =
               *(int *)(path_followers + param_1 + 0xa1e) + 1;
          position->x = *(int *)(path_followers + param_1 + 0x14);
          *(undefined4 *)(path_followers + param_1 + 0xa30) =
               *(undefined4 *)(path_followers + param_1 + 0x18);
          *(undefined2 *)(path_followers + param_1 + 0xa34) =
               *(undefined2 *)(path_followers + param_1 + 0x1c);
          goto LAB_00422421;
        }
        if (frame_48.local_48.in_vehicle == 0) {
          pbVar2 = path_followers + param_1 + 4;
          pbVar2[0] = 0;
          pbVar2[1] = 0;
          pbVar2[2] = 0;
          pbVar2[3] = 0;
        }
      }
    }
    if (frame_48.local_38 != 0) {
      iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
      frame_48.local_3c = 1;
      *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
      *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) =
           *(undefined4 *)(path_followers + param_1 + 0xa30);
      *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) =
           *(undefined2 *)(path_followers + param_1 + 0xa34);
      *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
      path_followers[param_1 + 0xa42] = 1;
      switch(frame_48.local_1c) {
      case 0:
        if ((int)uVar4 < frame_48.local_48.y) {
LAB_004226bf:
          path_followers[param_1 + 0xa42] = 0;
        }
        break;
      case 1:
        if ((int)uVar3 < frame_48.local_48.x) goto LAB_004226bf;
        break;
      case 2:
        if (frame_48.local_48.y < (int)uVar4) goto LAB_004226bf;
        break;
      case 3:
        if (frame_48.local_48.x < (int)uVar3) goto LAB_004226bf;
      }
    }
    if ((frame_48.local_48.x != uVar3) || (frame_48.local_48.y != uVar4)) {
      if (frame_48.local_48.in_vehicle != 0) {
        iVar8 = frame_48.local_48.x - uVar3;
        if (iVar8 < 0) {
          iVar8 = uVar3 - frame_48.local_48.x;
        }
        if (iVar8 < 2) {
          iVar8 = frame_48.local_48.y - uVar4;
          if (iVar8 < 0) {
            iVar8 = uVar4 - frame_48.local_48.y;
          }
          if (iVar8 < 2) goto LAB_00422421;
        }
      }
      if (path_followers[param_1 + 0xa42] != 0) {
        switch(*(int *)(path_followers + param_1 + 0xa3a)) {
        case 0:
          if ((int)uVar4 < frame_48.local_48.y) goto LAB_004228d7;
          break;
        case 1:
          if ((int)uVar3 < frame_48.local_48.x) goto LAB_004228d7;
          break;
        case 2:
          if (frame_48.local_48.y < (int)uVar4) goto LAB_004228d7;
          break;
        case 3:
          if (frame_48.local_48.x < (int)uVar3) goto LAB_004228d7;
        }
        switch(*(int *)(path_followers + param_1 + 0xa36) +
               *(int *)(path_followers + param_1 + 0xa3a) & 3) {
        case 0:
          if (frame_48.local_48.y < (int)uVar4) goto LAB_004228d7;
          break;
        case 1:
          if (frame_48.local_48.x < (int)uVar3) goto LAB_004228d7;
          break;
        case 2:
          if ((int)uVar4 < frame_48.local_48.y) goto LAB_004228d7;
          break;
        case 3:
          if ((int)uVar3 < frame_48.local_48.x) goto LAB_004228d7;
        }
        if ((int)frame_48.local_34 < (int)uVar3) {
          if (((int)(frame_48.local_34 - 1) <= frame_48.local_48.x) && (frame_48.local_48.x <= (int)(uVar3 + 1))) {
LAB_004227d4:
            if ((int)frame_48.local_30 < (int)uVar4) {
              if (((int)(frame_48.local_30 - 1) <= frame_48.local_48.y) && (frame_48.local_48.y <= (int)(uVar4 + 1))) {
LAB_00422815:
                if ((frame_48.local_34 != frame_48.local_48.x) || (frame_48.local_30 != frame_48.local_48.y)) {
                  frame_48.local_c.x = frame_48.local_48.x;
                  frame_48.local_c.y = frame_48.local_48.y;
                  frame_48.local_c.in_vehicle = frame_48.local_48.in_vehicle;
                  PART(frame_48.local_c,9,1) = PART(frame_48.local_48,9,1);
                  if ((PART(game_state,755277,1) == '\0') ||
                     ((PART(game_state,755278,1) != '\0' && (path_followers[param_1 + 0xa34] != 0)))) {
                    DAT_006513d7 = 0;
                  }
                  else {
                    DAT_006513d7 = 1;
                  }
                  cVar6 = probe_path_step(&frame_48.local_c,frame_48.local_1c,(int *)pbVar1);
                  if (cVar6 == '\0') {
                    frame_48.local_c.x = frame_48.local_c.x +
                                path_directions[*(int *)(path_followers + param_1 + 0xa3a)].x;
                    frame_48.local_c.y = frame_48.local_c.y +
                                path_directions[*(int *)(path_followers + param_1 + 0xa3a)].y;
                    if (((frame_48.local_c.x == uVar3) || (frame_48.local_c.y == uVar4)) ||
                       (cVar6 = probe_path_step(&frame_48.local_c,frame_48.local_1c,(int *)pbVar1), cVar6 == '\0'))
                    goto LAB_00422421;
                  }
                }
              }
            }
            else if (((int)frame_48.local_30 <= (int)uVar4) ||
                    ((frame_48.local_48.y <= (int)(frame_48.local_30 + 1) && ((int)(uVar4 - 1) <= frame_48.local_48.y))))
            goto LAB_00422815;
          }
        }
        else if (((int)frame_48.local_34 <= (int)uVar3) ||
                ((frame_48.local_48.x <= (int)(frame_48.local_34 + 1) && ((int)(uVar3 - 1) <= frame_48.local_48.x))))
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
    frame_48.local_3c = 1;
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
  if (frame_48.local_38 == 0) {
    iVar8 = *(int *)(path_followers + param_1 + 0xa1e);
    frame_48.local_3c = 1;
    *(int *)(pbVar1 + iVar8 * 10 + 0x1e) = position->x;
    *(undefined4 *)(pbVar1 + iVar8 * 10 + 0x22) = *(undefined4 *)(path_followers + param_1 + 0xa30);
    *(undefined2 *)(pbVar1 + iVar8 * 10 + 0x26) = *(undefined2 *)(path_followers + param_1 + 0xa34);
    *(int *)(path_followers + param_1 + 0xa1e) = *(int *)(path_followers + param_1 + 0xa1e) + 1;
  }
LAB_00422938:
  if ((frame_48.local_3c != 0) &&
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
