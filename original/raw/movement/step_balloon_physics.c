#include "../original.h"

// 004e89a0
/* WARNING: Removing unreachable block (ram,0x004e8c81) */
/* WARNING: Removing unreachable block (ram,0x004e8a2e) */
/* WARNING: Removing unreachable block (ram,0x004e8a38) */
/* WARNING: Removing unreachable block (ram,0x004e8c8b) */
/* Movement of a flying vehicle */

void step_balloon_physics(T_object *param_1)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  short sVar5;
  uint uVar6;
  int iVar7;
  int iVar8;
  short sVar9;
  int iVar10;
  uint uVar11;
  T_object *poVar12;
  undefined2 local_22;
  undefined2 local_20;
  ushort uStack_1c;
  short local_14;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; undefined4 local_8; short local_4; char tail[2]; } frame_10;

  *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x20;
  if ((param_1->flags2 & 0x4000) == 0) {
    frame_10.local_10.x = param_1->x;
    frame_10.local_10.y = param_1->y;
    frame_10.local_10.height = param_1->height;
    sVar5 = param_1->speed;
    if (1 < sVar5) {
      poVar12 = (T_object *)0x0;
      if (((*(ushort *)&param_1->field_0x7a != 0) &&
          (poVar1 = object_by_id[*(ushort *)&param_1->field_0x7a], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar12 = poVar1;
      }
      if (poVar12 == (T_object *)0x0) {
        if (sVar5 != 0) {
          uVar11 = (uint)(param_1->heading & 0x7ff);
          frame_10.local_10.y = frame_10.local_10.y +
                       (short)((uint)(*(int *)(cosine_table + uVar11 * 4) * (int)sVar5) >> 0x10);
          frame_10.local_10.x = frame_10.local_10.x +
                       (short)((uint)(*(int *)(sine_table + uVar11 * 4) * (int)sVar5) >> 0x10);
        }
        cVar3 = vehicle_can_land(param_1,&frame_10.local_10);
        if (cVar3 == '\0') {
          param_1->speed = 0;
        }
        else {
          move_object(param_1,&frame_10.local_10);
        }
      }
      else {
        if (param_1->field_0x9f == '\0') {
          uVar11 = (uint)(ushort)(poVar12->waypoint_x - param_1->x);
          uVar6 = (uint)(ushort)(poVar12->waypoint_y - param_1->y);
          if (0x7fff < uVar11) {
            uVar11 = uVar11 - 0x10000;
          }
          if (0x7fff < uVar6) {
            uVar6 = uVar6 - 0x10000;
          }
          uVar4 = calc_angle(uVar11,-uVar6);
          if ((param_1->field_0x92 & 4) == 0) {
            sVar5 = param_1->speed;
            if (sVar5 != 0) {
              iVar7 = (uint)(param_1->heading & 0x7ff) * 4;
              frame_10.local_10.y = frame_10.local_10.y +
                           (short)((uint)(*(int *)(cosine_table + iVar7) * (int)sVar5) >> 0x10);
              frame_10.local_10.x = frame_10.local_10.x +
                           (short)((uint)(*(int *)(sine_table + iVar7) * (int)sVar5) >> 0x10);
            }
            cVar3 = balloon_step_blocked(param_1,&frame_10.local_10);
            if (cVar3 != '\0') {
              param_1->field_0x9f = 9;
              *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 | 0x80000;
            }
            move_object(param_1,&frame_10.local_10);
          }
          if ((((poVar12->waypoint_x ^ param_1->x) & 0xfe00) != 0) ||
             (((poVar12->waypoint_y ^ param_1->y) & 0xfe00) != 0)) {
            iVar10 = (int)(short)(uVar4 & 0x7ff) - (int)(short)param_1->angle;
            iVar7 = iVar10;
            if (iVar10 < 0) {
              iVar7 = -iVar10;
            }
            if (0x400 < iVar7) {
              iVar7 = 0x800 - iVar7;
            }
            sVar5 = 0;
            if (iVar10 != 0) {
              iVar8 = iVar10;
              if (iVar10 < 0) {
                iVar8 = -iVar10;
              }
              if (0x400 < iVar8) {
                if (iVar10 < 0) {
                  iVar10 = iVar10 + 0x800;
                }
                else {
                  iVar10 = iVar10 + -0x800;
                }
              }
              sVar5 = 1;
              if (iVar10 < 0) {
                sVar5 = -1;
              }
            }
            sVar9 = (short)iVar7;
            if (movement_types[param_1->physics].turn_rate < (short)iVar7) {
              sVar9 = movement_types[param_1->physics].turn_rate;
            }
            uVar4 = sVar5 * sVar9 + param_1->angle & 0x7ff;
            param_1->angle = uVar4;
            param_1->heading = uVar4;
          }
        }
        if (param_1->field_0x9f != '\0') {
          if ((*(uint *)&param_1->field_0x92 & 0x80000) != 0) {
            *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 & 0xfff7ffff;
            iVar7 = param_1->speed * 0x18;
            bVar2 = false;
            param_1->speed = (short)((int)(iVar7 + (iVar7 >> 0x1f & 0x1fU)) >> 5);
            local_20 = CONCAT11(PART(frame_10.local_10.y,1,1),PART(frame_10.local_10.x,1,1));
            for (poVar1 = object_by_id
                          [(short)(&game_state.cells[0].first_object)
                                  [((local_20 & 0xfe) * 2 | local_20 & 0xfe00) * 2]];
                poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
              if (((poVar1->class == 4) && (poVar1 != param_1)) &&
                 ((poVar1->field_0x9f == '\0' &&
                  ((vehicle_types[poVar1->model].flags & 1) != 0)))) {
                bVar2 = true;
                break;
              }
            }
            if (bVar2) {
              uVar11 = (uint)(ushort)(param_1->x - poVar1->x);
              uVar6 = (uint)(ushort)(param_1->y - poVar1->y);
              if (0x7fff < uVar11) {
                uVar11 = uVar11 - 0x10000;
              }
              if (0x7fff < uVar6) {
                uVar6 = uVar6 - 0x10000;
              }
              uVar4 = calc_angle(uVar11,-uVar6);
              uVar6 = game_state.random * 0x24a1 + 0x24df;
              uVar11 = uVar6 >> 0xd;
              game_state.random = uVar11 | uVar6 * 0x80000;
              if ((uVar11 & 1) == 0) {
                uVar4 = (uVar4 & 0x7ff) - 0x100;
              }
              else {
                uVar4 = (uVar4 & 0x7ff) + 0x100;
              }
            }
            else {
              uVar6 = game_state.random * 0x24a1 + 0x24df;
              uVar11 = uVar6 >> 0xd;
              game_state.random = uVar11 | uVar6 * 0x80000;
              uStack_1c = (ushort)uVar11;
              uVar4 = uStack_1c & 0x7ff;
            }
            *(ushort *)&param_1->field_0x9c = uVar4 & 0x7ff;
          }
          sVar5 = param_1->speed;
          if (sVar5 != 0) {
            iVar7 = (uint)(*(ushort *)&param_1->field_0x9c & 0x7ff) * 4;
            frame_10.local_10.y = frame_10.local_10.y +
                         (short)((uint)(*(int *)(cosine_table + iVar7) * (int)sVar5) >> 0x10);
            frame_10.local_10.x = frame_10.local_10.x +
                         (short)((uint)(*(int *)(sine_table + iVar7) * (int)sVar5) >> 0x10);
          }
          move_object(param_1,&frame_10.local_10);
        }
        if ((((byte)level_flags & 4) != 0) && (poVar12->tribe == player_tribe)) {
          iVar10 = 0;
          bVar2 = false;
          PART(frame_10.local_8,0,2) = poVar12->x;
          PART(frame_10.local_8,2,2) = poVar12->y;
          frame_10.local_4 = poVar12->height;
          iVar7 = (poVar12->heading & 0x7ff) * 4;
          sVar5 = (undefined2)frame_10.local_8;
          sVar9 = PART(frame_10.local_8,2,2);
          do {
            local_22 = CONCAT11((char)((ushort)sVar9 >> 8),(char)((ushort)sVar5 >> 8));
            if (((&game_state.cells[0].flags)[(local_22 & 0xfe) * 2 | local_22 & 0xfe00] & 8) == 0)
            {
              bVar2 = true;
              break;
            }
            sVar5 = sVar5 + (short)((uint)(*(int *)(sine_table + iVar7) << 9) >> 0x10);
            iVar10 = iVar10 + 1;
            local_14 = (short)((uint)(*(int *)(cosine_table + iVar7) << 9) >> 0x10);
            sVar9 = sVar9 + local_14;
          } while (iVar10 < 5);
          if (bVar2) {
            reveal_cells(2,CONCAT22(uStack_1c,
                                    CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8))) &
                           0xfffffefe);
          }
        }
      }
    }
    adjust_balloon_height(param_1);
  }
  return;
}
